from django.db import models

from apps.common.choices import ConditionJoiner, RuleSeverity
from apps.common.models import TimeStampedModel


class Rule(TimeStampedModel):
    policy_version = models.ForeignKey(
        "policies.PolicyVersion",
        on_delete=models.CASCADE,
        related_name="rules",
    )
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    severity = models.CharField(
        max_length=16,
        choices=RuleSeverity.choices,
        default=RuleSeverity.WARNING,
    )
    condition_joiner = models.CharField(
        max_length=8,
        choices=ConditionJoiner.choices,
        default=ConditionJoiner.ALL,
    )
    condition = models.JSONField(default=dict)
    effect = models.JSONField(default=list)
    reason = models.TextField()
    enabled = models.BooleanField(default=True, db_index=True)
    priority = models.IntegerField(default=100, db_index=True)

    class Meta:
        ordering = ["policy_version", "priority", "name"]
        indexes = [models.Index(fields=["policy_version", "enabled", "priority"])]

    def __str__(self) -> str:
        return self.name
