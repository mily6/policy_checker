from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from apps.common.choices import PolicyDomain, PolicyStatus
from apps.common.models import TimeStampedModel


class Policy(TimeStampedModel):
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    domain = models.CharField(max_length=32, choices=PolicyDomain.choices)
    status = models.CharField(
        max_length=16,
        choices=PolicyStatus.choices,
        default=PolicyStatus.DRAFT,
        db_index=True,
    )
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="owned_policies",
    )
    current_version = models.ForeignKey(
        "policies.PolicyVersion",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="current_for_policies",
    )

    class Meta:
        ordering = ["domain", "name"]
        indexes = [models.Index(fields=["domain", "status"])]

    def __str__(self) -> str:
        return self.name


class PolicyVersion(TimeStampedModel):
    policy = models.ForeignKey(
        Policy,
        on_delete=models.CASCADE,
        related_name="versions",
    )
    version_number = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    status = models.CharField(
        max_length=16,
        choices=PolicyStatus.choices,
        default=PolicyStatus.DRAFT,
        db_index=True,
    )
    effective_from = models.DateTimeField(null=True, blank=True)
    effective_to = models.DateTimeField(null=True, blank=True)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="authored_policy_versions",
    )
    change_summary = models.TextField(blank=True)

    class Meta:
        ordering = ["policy", "-version_number"]
        constraints = [
            models.UniqueConstraint(
                fields=["policy", "version_number"],
                name="unique_policy_version_number",
            )
        ]
        indexes = [models.Index(fields=["status", "effective_from"])]

    def __str__(self) -> str:
        return f"{self.policy.name} v{self.version_number}"
