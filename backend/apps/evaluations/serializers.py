from rest_framework import serializers

from apps.evaluations.models import PolicyEvaluation, PolicyEvaluationRuleMatch


class PolicyEvaluationRuleMatchSerializer(serializers.ModelSerializer):
    class Meta:
        model = PolicyEvaluationRuleMatch
        fields = (
            "rule_name",
            "matched",
            "reason",
            "missing_fields",
            "required_approvers",
            "risk_points",
            "reason_codes",
            "priority",
        )


class PolicyEvaluationSerializer(serializers.ModelSerializer):
    rule_matches = PolicyEvaluationRuleMatchSerializer(many=True, read_only=True)

    class Meta:
        model = PolicyEvaluation
        fields = (
            "id",
            "decision",
            "evaluated_at",
            "duration_ms",
            "input_snapshot",
            "applied_policy_versions",
            "result_snapshot",
            "rule_matches",
        )
