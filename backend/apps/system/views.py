from drf_spectacular.utils import extend_schema
from rest_framework import viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from apps.audit.models import AuditEvent
from apps.audit.services import build_audit_changes, normalize_audit_value
from apps.system.models import DomainDictionaryEntry, SystemConfiguration
from apps.system.serializers import (
    DomainDictionaryEntrySerializer,
    HealthCheckSerializer,
    SystemConfigurationSerializer,
)
from apps.users.permissions import AdminOnlyPermission


@extend_schema(responses=HealthCheckSerializer)
@api_view(["GET"])
@permission_classes([AllowAny])
def health_check(request):
    return Response(
        {
            "status": "ok",
            "service": "policy-checker-api",
            "version": "0.1.0",
        }
    )


class DomainDictionaryEntryViewSet(viewsets.ModelViewSet):
    permission_classes = [AdminOnlyPermission]
    serializer_class = DomainDictionaryEntrySerializer
    queryset = DomainDictionaryEntry.objects.all()

    def get_queryset(self):
        queryset = super().get_queryset()
        params = self.request.query_params

        dictionary = params.get("dictionary")
        if dictionary:
            queryset = queryset.filter(dictionary=dictionary)

        is_active = params.get("is_active")
        if is_active in {"true", "false"}:
            queryset = queryset.filter(is_active=is_active == "true")

        search = params.get("search")
        if search:
            queryset = queryset.filter(label__icontains=search)

        return queryset

    def perform_create(self, serializer):
        entry = serializer.save()
        create_admin_audit_event(
            "ADMIN_DICTIONARY_ENTRY_CREATED",
            "DomainDictionaryEntry",
            entry.id,
            self.request.user,
            get_dictionary_audit_values(entry),
        )

    def perform_update(self, serializer):
        previous_values = get_dictionary_audit_values(serializer.instance)
        entry = serializer.save()
        changes = build_audit_changes(
            previous_values,
            get_dictionary_audit_values(entry),
        )
        if changes:
            create_admin_audit_event(
                "ADMIN_DICTIONARY_ENTRY_UPDATED",
                "DomainDictionaryEntry",
                entry.id,
                self.request.user,
                {"changes": changes},
            )

    def perform_destroy(self, instance):
        create_admin_audit_event(
            "ADMIN_DICTIONARY_ENTRY_DELETED",
            "DomainDictionaryEntry",
            instance.id,
            self.request.user,
            get_dictionary_audit_values(instance),
        )
        instance.delete()


class SystemConfigurationViewSet(viewsets.ModelViewSet):
    permission_classes = [AdminOnlyPermission]
    serializer_class = SystemConfigurationSerializer
    queryset = SystemConfiguration.objects.select_related("updated_by").all()

    def get_queryset(self):
        queryset = super().get_queryset()
        search = self.request.query_params.get("search")
        if search:
            queryset = queryset.filter(key__icontains=search)
        return queryset

    def perform_create(self, serializer):
        configuration = serializer.save(updated_by=self.request.user)
        create_admin_audit_event(
            "ADMIN_SYSTEM_CONFIGURATION_CREATED",
            "SystemConfiguration",
            configuration.id,
            self.request.user,
            get_configuration_audit_values(configuration),
        )

    def perform_update(self, serializer):
        previous_values = get_configuration_audit_values(serializer.instance)
        configuration = serializer.save(updated_by=self.request.user)
        changes = build_audit_changes(
            previous_values,
            get_configuration_audit_values(configuration),
        )
        if changes:
            create_admin_audit_event(
                "ADMIN_SYSTEM_CONFIGURATION_UPDATED",
                "SystemConfiguration",
                configuration.id,
                self.request.user,
                {"changes": changes},
            )

    def perform_destroy(self, instance):
        create_admin_audit_event(
            "ADMIN_SYSTEM_CONFIGURATION_DELETED",
            "SystemConfiguration",
            instance.id,
            self.request.user,
            get_configuration_audit_values(instance),
        )
        instance.delete()


def get_dictionary_audit_values(entry: DomainDictionaryEntry) -> dict:
    return {
        "dictionary": entry.dictionary,
        "code": entry.code,
        "label": entry.label,
        "description": entry.description,
        "is_active": entry.is_active,
        "sort_order": entry.sort_order,
    }


def get_configuration_audit_values(configuration: SystemConfiguration) -> dict:
    return {
        "key": configuration.key,
        "value": configuration.value,
        "description": configuration.description,
        "is_public": configuration.is_public,
    }


def create_admin_audit_event(
    action_name: str,
    resource_type: str,
    resource_id,
    actor,
    metadata: dict,
) -> None:
    AuditEvent.objects.create(
        actor=actor,
        action=action_name,
        resource_type=resource_type,
        resource_id=resource_id,
        metadata=normalize_audit_value(metadata),
    )
