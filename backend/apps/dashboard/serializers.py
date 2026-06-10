from rest_framework import serializers


class DashboardMetricCardSerializer(serializers.Serializer):
    label = serializers.CharField()
    value = serializers.CharField()
    trend = serializers.CharField()
    tone = serializers.ChoiceField(choices=("green", "amber", "red", "blue"))


class TopFiredRuleSerializer(serializers.Serializer):
    rule_name = serializers.CharField()
    fired_count = serializers.IntegerField()


class DashboardSummarySerializer(serializers.Serializer):
    generated_at = serializers.DateTimeField()
    scope = serializers.CharField()
    total_requests = serializers.IntegerField()
    created_last_7_days = serializers.IntegerField()
    auto_approved = serializers.IntegerField()
    automation_rate = serializers.IntegerField()
    needs_review = serializers.IntegerField()
    rejected = serializers.IntegerField()
    high_urgency_review = serializers.IntegerField()
    missing_information = serializers.IntegerField()
    average_decision_time_hours = serializers.FloatField(allow_null=True)
    top_missing_field = serializers.CharField(allow_null=True)
    top_missing_fields = serializers.ListField(child=serializers.CharField())
    top_fired_rules = TopFiredRuleSerializer(many=True)
    total_policies = serializers.IntegerField()
    policies_created_last_7_days = serializers.IntegerField()
    draft_policy_versions = serializers.IntegerField()
    policy_versions_in_review = serializers.IntegerField()
    published_policy_versions = serializers.IntegerField()
    archived_policy_versions = serializers.IntegerField()
    total_rules = serializers.IntegerField()
    enabled_rules = serializers.IntegerField()
    global_total_policies = serializers.IntegerField()
    global_policies_created_last_7_days = serializers.IntegerField()
    global_draft_policy_versions = serializers.IntegerField()
    global_policy_versions_in_review = serializers.IntegerField()
    global_published_policy_versions = serializers.IntegerField()
    global_archived_policy_versions = serializers.IntegerField()
    global_total_rules = serializers.IntegerField()
    global_enabled_rules = serializers.IntegerField()
    cards = DashboardMetricCardSerializer(many=True)
    policy_cards = DashboardMetricCardSerializer(many=True)
    global_policy_cards = DashboardMetricCardSerializer(many=True)
