from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.attachments.models import RequestAttachment


class AttachmentUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ("id", "username", "email", "first_name", "last_name")


class RequestAttachmentSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    request = serializers.UUIDField(source="request_id", read_only=True)
    uploaded_by = AttachmentUserSerializer(read_only=True)

    class Meta:
        model = RequestAttachment
        fields = (
            "id",
            "request",
            "uploaded_by",
            "attachment_type",
            "original_filename",
            "content_type",
            "size_bytes",
            "description",
            "file_url",
            "created_at",
            "updated_at",
        )

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_file_url(self, instance: RequestAttachment) -> str | None:
        if not instance.file:
            return None

        return instance.file.url


class RequestAttachmentWriteSerializer(serializers.Serializer):
    file = serializers.FileField()
    attachment_type = serializers.ChoiceField(
        choices=RequestAttachment._meta.get_field("attachment_type").choices,
        default="OTHER",
    )
    description = serializers.CharField(required=False, allow_blank=True)
