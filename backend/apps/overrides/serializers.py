from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.overrides.models import ManualOverride


class OverrideUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ("id", "username", "email", "first_name", "last_name")


class OverrideAttachmentSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    original_filename = serializers.CharField()
    attachment_type = serializers.CharField()


class ManualOverrideSerializer(serializers.ModelSerializer):
    request = serializers.UUIDField(source="request_id", read_only=True)
    evaluation_id = serializers.SerializerMethodField()
    created_by = OverrideUserSerializer(read_only=True)
    approved_by = OverrideUserSerializer(read_only=True)
    attachment = serializers.SerializerMethodField()

    class Meta:
        model = ManualOverride
        fields = (
            "id",
            "request",
            "evaluation_id",
            "original_decision",
            "new_decision",
            "reason",
            "comment",
            "created_by",
            "approved_by",
            "attachment",
            "created_at",
            "updated_at",
        )

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_evaluation_id(self, instance: ManualOverride) -> str | None:
        if instance.evaluation_id is None:
            return None

        return str(instance.evaluation_id)

    @extend_schema_field(OverrideAttachmentSerializer(allow_null=True))
    def get_attachment(self, instance: ManualOverride) -> dict | None:
        if instance.attachment is None:
            return None

        return {
            "id": instance.attachment.id,
            "original_filename": instance.attachment.original_filename,
            "attachment_type": instance.attachment.attachment_type,
        }
