from django.conf import settings
from django.db import models

from apps.common.choices import (
    Currency,
    DataClassification,
    Decision,
    PurchaseCategory,
    RequestStatus,
    RequestType,
    Urgency,
    VendorRisk,
)
from apps.common.models import TimeStampedModel


class PurchaseRequest(TimeStampedModel):
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    type = models.CharField(
        max_length=32,
        choices=RequestType.choices,
        null=True,
        blank=True,
    )
    category = models.CharField(
        max_length=32,
        choices=PurchaseCategory.choices,
        null=True,
        blank=True,
    )
    status = models.CharField(
        max_length=32,
        choices=RequestStatus.choices,
        default=RequestStatus.DRAFT,
        db_index=True,
    )
    decision = models.CharField(
        max_length=32,
        choices=Decision.choices,
        null=True,
        blank=True,
        db_index=True,
    )
    annual_cost = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        null=True,
        blank=True,
    )
    currency = models.CharField(
        max_length=3,
        choices=Currency.choices,
        null=True,
        blank=True,
    )
    department = models.CharField(max_length=120, blank=True)
    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="purchase_requests",
    )
    business_owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="business_owned_requests",
    )
    budget_owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="budget_owned_requests",
    )
    vendor_name = models.CharField(max_length=255, blank=True)
    vendor_country = models.CharField(max_length=2, blank=True)
    vendor_risk = models.CharField(
        max_length=16,
        choices=VendorRisk.choices,
        default=VendorRisk.UNKNOWN,
    )
    processes_personal_data = models.BooleanField(default=False)
    data_categories = models.JSONField(default=list, blank=True)
    data_classification = models.CharField(
        max_length=32,
        choices=DataClassification.choices,
        default=DataClassification.NONE,
    )
    has_dpa = models.BooleanField(null=True, blank=True)
    personal_data_transfer_outside_eea = models.BooleanField(null=True, blank=True)
    security_questionnaire_required = models.BooleanField(default=False)
    urgency = models.CharField(
        max_length=16,
        choices=Urgency.choices,
        default=Urgency.NORMAL,
    )
    justification = models.TextField(blank=True)
    input_data = models.JSONField(default=dict, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    last_evaluated_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "decision"]),
            models.Index(fields=["category", "department"]),
            models.Index(fields=["vendor_name"]),
        ]

    def __str__(self) -> str:
        return self.title
