from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.audit.models import AuditEvent


class AuditActorSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    username = serializers.CharField()
    email = serializers.EmailField()
    first_name = serializers.CharField()
    last_name = serializers.CharField()


class AuditEventSerializer(serializers.ModelSerializer):
    actor = serializers.SerializerMethodField()
    request_id = serializers.SerializerMethodField()
    request_title = serializers.SerializerMethodField()

    class Meta:
        model = AuditEvent
        fields = (
            "id",
            "action",
            "resource_type",
            "resource_id",
            "request_id",
            "request_title",
            "actor",
            "metadata",
            "occurred_at",
        )

    @extend_schema_field(AuditActorSerializer(allow_null=True))
    def get_actor(self, instance: AuditEvent) -> dict | None:
        if instance.actor is None:
            return None

        return {
            "id": instance.actor.id,
            "username": instance.actor.username,
            "email": instance.actor.email,
            "first_name": instance.actor.first_name,
            "last_name": instance.actor.last_name,
        }

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_request_id(self, instance: AuditEvent) -> str | None:
        if instance.request_id is None:
            return None

        return str(instance.request_id)

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_request_title(self, instance: AuditEvent) -> str | None:
        if instance.request is None:
            return None

        return instance.request.title
