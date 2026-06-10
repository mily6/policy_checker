from django.conf import settings
from django.db import models

from apps.common.choices import Decision
from apps.common.models import TimeStampedModel


class PolicyEvaluation(TimeStampedModel):
    request = models.ForeignKey(
        "purchase_requests.PurchaseRequest",
        on_delete=models.CASCADE,
        related_name="evaluations",
    )
    decision = models.CharField(max_length=32, choices=Decision.choices, db_index=True)
    input_snapshot = models.JSONField()
    result_snapshot = models.JSONField()
    applied_policy_versions = models.JSONField(default=list)
    evaluated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="policy_evaluations",
    )
    evaluated_at = models.DateTimeField(auto_now_add=True, db_index=True)
    duration_ms = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["-evaluated_at"]
        indexes = [models.Index(fields=["request", "-evaluated_at"])]

    def __str__(self) -> str:
        return f"{self.request_id} - {self.decision}"


class PolicyEvaluationRuleMatch(TimeStampedModel):
    evaluation = models.ForeignKey(
        PolicyEvaluation,
        on_delete=models.CASCADE,
        related_name="rule_matches",
    )
    rule = models.ForeignKey(
        "rules.Rule",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="evaluation_matches",
    )
    policy_version = models.ForeignKey(
        "policies.PolicyVersion",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="evaluation_rule_matches",
    )
    rule_name = models.CharField(max_length=255)
    matched = models.BooleanField(default=False, db_index=True)
    effects = models.JSONField(default=list, blank=True)
    reason = models.TextField(blank=True)
    facts = models.JSONField(default=dict, blank=True)
    missing_fields = models.JSONField(default=list, blank=True)
    required_approvers = models.JSONField(default=list, blank=True)
    risk_points = models.IntegerField(default=0)
    reason_codes = models.JSONField(default=list, blank=True)
    rule_snapshot = models.JSONField(default=dict, blank=True)
    priority = models.IntegerField(default=100)

    class Meta:
        ordering = ["priority", "rule_name"]
        indexes = [models.Index(fields=["evaluation", "matched"])]

    def __str__(self) -> str:
        return self.rule_name
