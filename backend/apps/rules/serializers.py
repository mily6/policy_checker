from rest_framework import serializers

from apps.common.choices import ConditionJoiner, PolicyStatus, RuleSeverity
from apps.policies.models import PolicyVersion
from apps.rules.models import Rule
from apps.rules.validators import validate_condition_payload, validate_effect_payload


class RulePolicyVersionSummarySerializer(serializers.ModelSerializer):
    policy_name = serializers.CharField(source="policy.name", read_only=True)

    class Meta:
        model = PolicyVersion
        fields = ("id", "policy_name", "version_number", "status")


class RuleSerializer(serializers.ModelSerializer):
    policy_version = RulePolicyVersionSummarySerializer(read_only=True)

    class Meta:
        model = Rule
        fields = (
            "id",
            "policy_version",
            "name",
            "description",
            "severity",
            "condition_joiner",
            "condition",
            "effect",
            "reason",
            "enabled",
            "priority",
            "created_at",
            "updated_at",
        )


class RuleWriteSerializer(serializers.ModelSerializer):
    policy_version_id = serializers.PrimaryKeyRelatedField(
        source="policy_version",
        queryset=PolicyVersion.objects.select_related("policy").all(),
    )

    class Meta:
        model = Rule
        fields = (
            "policy_version_id",
            "name",
            "description",
            "severity",
            "condition_joiner",
            "condition",
            "effect",
            "reason",
            "enabled",
            "priority",
        )

    def validate_policy_version_id(self, policy_version: PolicyVersion):
        if policy_version.status != PolicyStatus.DRAFT:
            raise serializers.ValidationError(
                "Rules can only be changed on draft policy versions."
            )
        return policy_version

    def validate_condition(self, value):
        return validate_condition_payload(value)

    def validate_effect(self, value):
        return validate_effect_payload(value)

    def validate(self, attrs):
        instance = getattr(self, "instance", None)
        policy_version = attrs.get(
            "policy_version",
            instance.policy_version if instance else None,
        )
        if policy_version and policy_version.status != PolicyStatus.DRAFT:
            raise serializers.ValidationError(
                "Rules can only be changed on draft policy versions."
            )
        return attrs


class RuleTestSerializer(serializers.Serializer):
    input_data = serializers.DictField()
    policy_version_id = serializers.PrimaryKeyRelatedField(
        source="policy_version",
        queryset=PolicyVersion.objects.all(),
        required=False,
        allow_null=True,
    )


class RuleTestResponseSerializer(serializers.Serializer):
    decision = serializers.CharField()
    matched_rules = serializers.ListField(child=serializers.DictField())
    unmatched_rules = serializers.ListField(child=serializers.DictField())
    missing_fields = serializers.ListField(child=serializers.CharField())
    required_approvers = serializers.ListField(child=serializers.CharField())
    reasons = serializers.ListField(child=serializers.CharField())
    next_steps = serializers.ListField(child=serializers.CharField())
    reason_codes = serializers.ListField(child=serializers.CharField())
    risk_points = serializers.IntegerField()
    facts = serializers.DictField()
    applied_policy_versions = serializers.ListField(child=serializers.DictField())
    rules_tested = serializers.IntegerField()


class RuleImportItemSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=255)
    description = serializers.CharField(required=False, allow_blank=True)
    severity = serializers.ChoiceField(choices=RuleSeverity.choices)
    condition_joiner = serializers.ChoiceField(choices=ConditionJoiner.choices)
    condition = serializers.DictField()
    effect = serializers.ListField(child=serializers.DictField())
    reason = serializers.CharField()
    enabled = serializers.BooleanField(default=True)
    priority = serializers.IntegerField(default=100)

    def validate_condition(self, value):
        return validate_condition_payload(value)

    def validate_effect(self, value):
        return validate_effect_payload(value)


class RuleImportSerializer(serializers.Serializer):
    policy_version_id = serializers.PrimaryKeyRelatedField(
        source="policy_version",
        queryset=PolicyVersion.objects.select_related("policy").all(),
    )
    replace_existing = serializers.BooleanField(default=False)
    rules = RuleImportItemSerializer(many=True)

    def validate_policy_version_id(self, policy_version: PolicyVersion):
        if policy_version.status != PolicyStatus.DRAFT:
            raise serializers.ValidationError(
                "Rules can only be imported into draft policy versions."
            )
        return policy_version


class RuleExportSerializer(serializers.Serializer):
    schema_version = serializers.IntegerField()
    exported_at = serializers.DateTimeField()
    exported_by = serializers.UUIDField()
    count = serializers.IntegerField()
    rules = RuleImportItemSerializer(many=True)


class RuleImportResponseSerializer(serializers.Serializer):
    imported_count = serializers.IntegerField()
    policy_version_id = serializers.UUIDField()
    rules = RuleSerializer(many=True)
