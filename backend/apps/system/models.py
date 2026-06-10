from django.conf import settings
from django.db import models

from apps.common.models import TimeStampedModel


class DomainDictionaryEntry(TimeStampedModel):
    class DictionaryCode(models.TextChoices):
        POLICY_DOMAIN = "POLICY_DOMAIN", "Policy domain"
        POLICY_STATUS = "POLICY_STATUS", "Policy status"
        REQUEST_TYPE = "REQUEST_TYPE", "Request type"
        PURCHASE_CATEGORY = "PURCHASE_CATEGORY", "Purchase category"
        CURRENCY = "CURRENCY", "Currency"
        DATA_CLASSIFICATION = "DATA_CLASSIFICATION", "Data classification"
        URGENCY = "URGENCY", "Urgency"
        VENDOR_RISK = "VENDOR_RISK", "Vendor risk"
        RULE_SEVERITY = "RULE_SEVERITY", "Rule severity"
        CONDITION_JOINER = "CONDITION_JOINER", "Condition joiner"
        ATTACHMENT_TYPE = "ATTACHMENT_TYPE", "Attachment type"
        RULE_OPERATOR = "RULE_OPERATOR", "Rule operator"
        RULE_EFFECT = "RULE_EFFECT", "Rule effect"

    dictionary = models.CharField(
        max_length=64,
        choices=DictionaryCode.choices,
        db_index=True,
    )
    code = models.CharField(max_length=80)
    label = models.CharField(max_length=160)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    sort_order = models.PositiveIntegerField(default=100)

    class Meta:
        ordering = ["dictionary", "sort_order", "code"]
        constraints = [
            models.UniqueConstraint(
                fields=["dictionary", "code"],
                name="unique_domain_dictionary_entry",
            )
        ]

    def __str__(self) -> str:
        return f"{self.dictionary}:{self.code}"


class SystemConfiguration(TimeStampedModel):
    key = models.CharField(max_length=120, unique=True)
    value = models.JSONField(default=dict, blank=True)
    description = models.TextField(blank=True)
    is_public = models.BooleanField(default=False)
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="updated_system_configurations",
    )

    class Meta:
        ordering = ["key"]

    def __str__(self) -> str:
        return self.key


DomainDictionaryCode = DomainDictionaryEntry.DictionaryCode
