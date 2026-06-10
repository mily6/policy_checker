from django.conf import settings
from django.db import models

from apps.common.choices import Decision
from apps.common.models import TimeStampedModel


class ManualOverride(TimeStampedModel):
    request = models.ForeignKey(
        "purchase_requests.PurchaseRequest",
        on_delete=models.CASCADE,
        related_name="manual_overrides",
    )
    evaluation = models.ForeignKey(
        "evaluations.PolicyEvaluation",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="manual_overrides",
    )
    original_decision = models.CharField(max_length=32, choices=Decision.choices)
    new_decision = models.CharField(max_length=32, choices=Decision.choices)
    reason = models.CharField(max_length=255)
    comment = models.TextField()
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_manual_overrides",
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="approved_manual_overrides",
    )
    attachment = models.ForeignKey(
        "attachments.RequestAttachment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="manual_overrides",
    )

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["request", "new_decision"])]

    def __str__(self) -> str:
        return f"{self.original_decision} -> {self.new_decision}"
