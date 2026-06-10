from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.policies.models import Policy, PolicyVersion


class PolicyUserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ("id", "username", "email", "first_name", "last_name")


class PolicyVersionSummaryForPolicySerializer(serializers.ModelSerializer):
    class Meta:
        model = PolicyVersion
        fields = ("id", "version_number", "status", "effective_from", "effective_to")


class PolicySerializer(serializers.ModelSerializer):
    owner = PolicyUserSummarySerializer(read_only=True)
    current_version = PolicyVersionSummaryForPolicySerializer(read_only=True)
    versions_count = serializers.IntegerField(read_only=True)
    rules_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Policy
        fields = (
            "id",
            "name",
            "description",
            "domain",
            "status",
            "owner",
            "current_version",
            "versions_count",
            "rules_count",
            "created_at",
            "updated_at",
        )


class PolicyWriteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Policy
        fields = ("name", "description", "domain")


class CreatePolicyVersionSerializer(serializers.Serializer):
    change_summary = serializers.CharField(required=False, allow_blank=True)
    clone_from_current = serializers.BooleanField(default=True)


class PolicyVersionRejectSerializer(serializers.Serializer):
    reason = serializers.CharField(required=False, allow_blank=True, max_length=255)


class PolicyVersionUnarchiveSerializer(serializers.Serializer):
    comment = serializers.CharField(required=True, allow_blank=False, max_length=500)


class PolicyVersionSerializer(serializers.ModelSerializer):
    policy_name = serializers.CharField(source="policy.name", read_only=True)
    policy_domain = serializers.CharField(source="policy.domain", read_only=True)
    author = PolicyUserSummarySerializer(read_only=True)
    rules_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = PolicyVersion
        fields = (
            "id",
            "policy",
            "policy_name",
            "policy_domain",
            "version_number",
            "status",
            "effective_from",
            "effective_to",
            "author",
            "change_summary",
            "rules_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("version_number", "status", "effective_from", "author")


class PolicyVersionCreateSerializer(serializers.Serializer):
    policy_id = serializers.PrimaryKeyRelatedField(
        source="policy",
        queryset=Policy.objects.all(),
    )
    change_summary = serializers.CharField(required=False, allow_blank=True)
    clone_from_current = serializers.BooleanField(default=True)
