from django.core.exceptions import PermissionDenied
from django.db.models import Count
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.audit.models import AuditEvent
from apps.audit.services import build_audit_changes
from apps.policies.models import Policy, PolicyVersion
from apps.policies.serializers import (
    CreatePolicyVersionSerializer,
    PolicySerializer,
    PolicyVersionCreateSerializer,
    PolicyVersionRejectSerializer,
    PolicyVersionSerializer,
    PolicyVersionUnarchiveSerializer,
    PolicyWriteSerializer,
)
from apps.policies.services import (
    PolicyLifecycleError,
    archive_policy,
    archive_policy_version,
    create_policy_version,
    create_policy_with_initial_version,
    publish_policy_version,
    reject_policy_version,
    submit_policy_version_for_review,
    unarchive_policy_version,
)
from apps.users.models import RoleCode
from apps.users.permissions import (
    PolicyPermission,
    PolicyVersionPermission,
    can_manage_policy,
    has_any_role,
    is_admin_user,
)


class PolicyViewSet(viewsets.ModelViewSet):
    permission_classes = [PolicyPermission]
    queryset = (
        Policy.objects.select_related("owner", "current_version")
        .annotate(
            versions_count=Count("versions", distinct=True),
            rules_count=Count("versions__rules", distinct=True),
        )
        .all()
    )

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return PolicyWriteSerializer
        return PolicySerializer

    def get_queryset(self):
        queryset = restrict_policies_for_user(super().get_queryset(), self.request.user)
        params = self.request.query_params

        for field in ("domain", "status", "owner"):
            value = params.get(field)
            if value:
                model_field = field if field != "owner" else "owner_id"
                queryset = queryset.filter(**{model_field: value})

        search = params.get("search")
        if search:
            queryset = queryset.filter(name__icontains=search)

        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        policy = create_policy_with_initial_version(
            owner=request.user,
            **serializer.validated_data,
        )
        read_serializer = PolicySerializer(
            policy,
            context=self.get_serializer_context(),
        )
        return Response(read_serializer.data, status=status.HTTP_201_CREATED)

    def perform_update(self, serializer):
        previous_values = get_policy_audit_values(serializer.instance)
        policy = serializer.save()
        changes = build_audit_changes(previous_values, get_policy_audit_values(policy))
        if changes:
            AuditEvent.objects.create(
                actor=self.request.user,
                action="POLICY_UPDATED",
                resource_type="Policy",
                resource_id=policy.id,
                metadata={"changes": changes},
            )

    @action(detail=True, methods=["post"])
    def create_version(self, request, pk=None):
        policy = self.get_object()
        serializer = CreatePolicyVersionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            version = create_policy_version(
                policy=policy,
                author=request.user,
                change_summary=serializer.validated_data.get("change_summary", ""),
                clone_from_current=serializer.validated_data["clone_from_current"],
            )
        except PolicyLifecycleError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            PolicyVersionSerializer(
                version,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def submit_for_review(self, request, pk=None):
        policy = self.get_object()
        if policy.current_version is None:
            return Response(
                {"detail": "Policy has no current version."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return submit_version_response(policy.current_version, request.user)

    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        policy = archive_policy(self.get_object(), request.user)
        return Response(
            PolicySerializer(policy, context=self.get_serializer_context()).data
        )


class PolicyVersionViewSet(viewsets.ModelViewSet):
    permission_classes = [PolicyVersionPermission]
    queryset = (
        PolicyVersion.objects.select_related("policy", "author")
        .annotate(rules_count=Count("rules", distinct=True))
        .all()
    )

    def get_serializer_class(self):
        if self.action == "create":
            return PolicyVersionCreateSerializer
        return PolicyVersionSerializer

    def get_queryset(self):
        queryset = restrict_policy_versions_for_user(
            super().get_queryset(),
            self.request.user,
        )
        params = self.request.query_params

        for query_param, model_field in {
            "policy": "policy_id",
            "status": "status",
            "domain": "policy__domain",
        }.items():
            value = params.get(query_param)
            if value:
                queryset = queryset.filter(**{model_field: value})

        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not can_manage_policy(request.user, serializer.validated_data["policy"]):
            raise PermissionDenied("You cannot create versions for this policy.")
        try:
            version = create_policy_version(
                policy=serializer.validated_data["policy"],
                author=request.user,
                change_summary=serializer.validated_data.get("change_summary", ""),
                clone_from_current=serializer.validated_data["clone_from_current"],
            )
        except PolicyLifecycleError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            PolicyVersionSerializer(
                version,
                context=self.get_serializer_context(),
            ).data,
            status=status.HTTP_201_CREATED,
        )

    @action(detail=True, methods=["post"])
    def submit_for_review(self, request, pk=None):
        return submit_version_response(self.get_object(), request.user)

    @action(detail=True, methods=["post"])
    def publish(self, request, pk=None):
        try:
            version = publish_policy_version(self.get_object(), request.user)
        except PolicyLifecycleError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            PolicyVersionSerializer(version, context=self.get_serializer_context()).data
        )

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        serializer = PolicyVersionRejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            version = reject_policy_version(
                self.get_object(),
                request.user,
                serializer.validated_data.get("reason", ""),
            )
        except PolicyLifecycleError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            PolicyVersionSerializer(version, context=self.get_serializer_context()).data
        )

    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        version = archive_policy_version(self.get_object(), request.user)
        return Response(
            PolicyVersionSerializer(version, context=self.get_serializer_context()).data
        )

    @action(detail=True, methods=["post"])
    def unarchive(self, request, pk=None):
        serializer = PolicyVersionUnarchiveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            version = unarchive_policy_version(
                self.get_object(),
                request.user,
                serializer.validated_data["comment"],
            )
        except PolicyLifecycleError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            PolicyVersionSerializer(version, context=self.get_serializer_context()).data
        )


def submit_version_response(version: PolicyVersion, actor):
    try:
        version = submit_policy_version_for_review(version, actor)
    except PolicyLifecycleError as exc:
        return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    return Response(PolicyVersionSerializer(version).data)


def get_policy_audit_values(policy: Policy) -> dict:
    return {
        "name": policy.name,
        "description": policy.description,
        "domain": policy.domain,
    }


def restrict_policies_for_user(queryset, user):
    if is_admin_user(user) or has_any_role(
        user,
        RoleCode.POLICY_APPROVER,
    ):
        return queryset
    if has_any_role(user, RoleCode.POLICY_OWNER):
        return queryset.filter(owner=user)

    return queryset.none()


def restrict_policy_versions_for_user(queryset, user):
    if is_admin_user(user) or has_any_role(
        user,
        RoleCode.POLICY_APPROVER,
    ):
        return queryset
    if has_any_role(user, RoleCode.POLICY_OWNER):
        return queryset.filter(policy__owner=user)

    return queryset.none()
