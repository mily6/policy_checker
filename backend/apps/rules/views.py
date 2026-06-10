from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.audit.models import AuditEvent
from apps.audit.services import build_audit_changes, normalize_audit_value
from apps.evaluations.services import build_rule_payload
from apps.rules.models import Rule
from apps.rules.serializers import (
    RuleExportSerializer,
    RuleImportResponseSerializer,
    RuleImportSerializer,
    RuleSerializer,
    RuleTestResponseSerializer,
    RuleTestSerializer,
    RuleWriteSerializer,
)
from apps.rules_engine import evaluate_policy
from apps.users.models import RoleCode
from apps.users.permissions import (
    RulePermission,
    can_manage_policy_version,
    has_any_role,
    is_admin_user,
)


class RuleViewSet(viewsets.ModelViewSet):
    permission_classes = [RulePermission]
    queryset = Rule.objects.select_related("policy_version__policy").all()

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return RuleWriteSerializer
        return RuleSerializer

    def get_queryset(self):
        queryset = restrict_rules_for_user(super().get_queryset(), self.request.user)
        params = self.request.query_params

        for query_param, model_field in {
            "policy_version": "policy_version_id",
            "policy": "policy_version__policy_id",
            "severity": "severity",
            "enabled": "enabled",
        }.items():
            value = params.get(query_param)
            if value:
                queryset = queryset.filter(**{model_field: value})

        search = params.get("search")
        if search:
            queryset = queryset.filter(name__icontains=search)

        return queryset

    def perform_create(self, serializer):
        policy_version = serializer.validated_data["policy_version"]
        if not can_manage_policy_version(self.request.user, policy_version):
            raise PermissionDenied("You cannot create rules for this policy version.")
        rule = serializer.save()
        create_rule_audit_event("RULE_CREATED", rule, self.request.user)

    def perform_update(self, serializer):
        policy_version = serializer.validated_data.get(
            "policy_version",
            serializer.instance.policy_version,
        )
        if not can_manage_policy_version(self.request.user, policy_version):
            raise PermissionDenied("You cannot update rules for this policy version.")

        previous_values = get_rule_audit_values(serializer.instance)
        rule = serializer.save()
        changes = build_audit_changes(previous_values, get_rule_audit_values(rule))
        if changes:
            create_rule_audit_event(
                "RULE_UPDATED",
                rule,
                self.request.user,
                {"changes": changes},
            )

    def perform_destroy(self, instance):
        serializer = RuleWriteSerializer(instance=instance, data={}, partial=True)
        serializer.is_valid(raise_exception=True)
        create_rule_audit_event(
            "RULE_DELETED",
            instance,
            self.request.user,
            {"rule_snapshot": get_rule_audit_values(instance)},
        )
        instance.delete()

    @extend_schema(request=RuleTestSerializer, responses=RuleTestResponseSerializer)
    @action(detail=False, methods=["post"], url_path="test")
    def test(self, request):
        serializer = RuleTestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        rules = self.get_queryset().filter(enabled=True)
        policy_version = serializer.validated_data.get("policy_version")
        if policy_version is not None:
            rules = rules.filter(policy_version=policy_version)

        rule_payloads = [build_rule_payload(rule) for rule in rules]
        result = evaluate_policy(serializer.validated_data["input_data"], rule_payloads)
        payload = result.to_dict()
        payload["rules_tested"] = len(rule_payloads)

        return Response(payload)

    @extend_schema(responses=RuleExportSerializer)
    @action(detail=False, methods=["get"], url_path="export")
    def export(self, request):
        rules = self.get_queryset()
        policy_version_id = request.query_params.get("policy_version")
        if policy_version_id:
            rules = rules.filter(policy_version_id=policy_version_id)

        exported_rules = [get_rule_import_values(rule) for rule in rules]
        payload = {
            "schema_version": 1,
            "exported_at": timezone.now(),
            "exported_by": request.user.id,
            "count": len(exported_rules),
            "rules": exported_rules,
        }
        response = Response(payload)
        response["Content-Disposition"] = 'attachment; filename="rules-export.json"'
        return response

    @extend_schema(
        request=RuleImportSerializer,
        responses={201: RuleImportResponseSerializer},
    )
    @action(detail=False, methods=["post"], url_path="import")
    @transaction.atomic
    def import_rules(self, request):
        serializer = RuleImportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        policy_version = serializer.validated_data["policy_version"]
        if not can_manage_policy_version(request.user, policy_version):
            raise PermissionDenied("You cannot import rules for this policy version.")

        if serializer.validated_data["replace_existing"]:
            Rule.objects.filter(policy_version=policy_version).delete()

        imported_rules = [
            Rule.objects.create(policy_version=policy_version, **rule_payload)
            for rule_payload in serializer.validated_data["rules"]
        ]
        AuditEvent.objects.create(
            actor=request.user,
            action="RULES_IMPORTED",
            resource_type="PolicyVersion",
            resource_id=policy_version.id,
            metadata=normalize_audit_value(
                {
                    "policy_id": str(policy_version.policy_id),
                    "policy_version_id": str(policy_version.id),
                    "imported_count": len(imported_rules),
                    "replace_existing": serializer.validated_data["replace_existing"],
                }
            ),
        )

        return Response(
            {
                "imported_count": len(imported_rules),
                "policy_version_id": str(policy_version.id),
                "rules": RuleSerializer(
                    imported_rules,
                    many=True,
                    context=self.get_serializer_context(),
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


def restrict_rules_for_user(queryset, user):
    if is_admin_user(user) or has_any_role(
        user,
        RoleCode.POLICY_APPROVER,
    ):
        return queryset
    if has_any_role(user, RoleCode.POLICY_OWNER):
        return queryset.filter(policy_version__policy__owner=user)

    return queryset.none()


def get_rule_audit_values(rule: Rule) -> dict:
    return {
        "policy_id": rule.policy_version.policy_id,
        "policy_version_id": rule.policy_version_id,
        "name": rule.name,
        "description": rule.description,
        "severity": rule.severity,
        "condition_joiner": rule.condition_joiner,
        "condition": rule.condition,
        "effect": rule.effect,
        "reason": rule.reason,
        "enabled": rule.enabled,
        "priority": rule.priority,
    }


def get_rule_import_values(rule: Rule) -> dict:
    return {
        "name": rule.name,
        "description": rule.description,
        "severity": rule.severity,
        "condition_joiner": rule.condition_joiner,
        "condition": rule.condition,
        "effect": rule.effect,
        "reason": rule.reason,
        "enabled": rule.enabled,
        "priority": rule.priority,
    }


def create_rule_audit_event(
    action_name: str,
    rule: Rule,
    actor,
    metadata: dict | None = None,
) -> None:
    event_metadata = {
        "policy_id": str(rule.policy_version.policy_id),
        "policy_version_id": str(rule.policy_version_id),
        "rule_name": rule.name,
        **(metadata or {}),
    }
    AuditEvent.objects.create(
        actor=actor,
        action=action_name,
        resource_type="Rule",
        resource_id=rule.id,
        metadata=normalize_audit_value(event_metadata),
    )
