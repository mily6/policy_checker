from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.comments.models import RequestComment


class CommentAuthorSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ("id", "username", "email", "first_name", "last_name")


class RequestCommentSerializer(serializers.ModelSerializer):
    author = CommentAuthorSerializer(read_only=True)
    request = serializers.UUIDField(source="request_id", read_only=True)

    class Meta:
        model = RequestComment
        fields = (
            "id",
            "request",
            "author",
            "visibility",
            "body",
            "created_at",
            "updated_at",
        )


class RequestCommentWriteSerializer(serializers.Serializer):
    body = serializers.CharField()
    visibility = serializers.ChoiceField(
        choices=RequestComment._meta.get_field("visibility").choices,
        default="PUBLIC",
    )
