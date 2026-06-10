import uuid

from django.contrib.auth.models import AbstractUser
from django.db import models

from apps.common.models import TimeStampedModel


class RoleCode(models.TextChoices):
    REQUESTER = "REQUESTER", "Requester"
    REVIEWER = "REVIEWER", "Reviewer"
    POLICY_OWNER = "POLICY_OWNER", "Policy owner"
    POLICY_APPROVER = "POLICY_APPROVER", "Policy approver"
    ADMIN = "ADMIN", "Admin"
    AUDITOR = "AUDITOR", "Auditor"


class Role(TimeStampedModel):
    code = models.CharField(max_length=32, choices=RoleCode.choices, unique=True)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["code"]

    def __str__(self) -> str:
        return self.name


class User(AbstractUser):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    roles = models.ManyToManyField(Role, blank=True, related_name="users")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["username"]

    def has_role(self, role_code: RoleCode | str) -> bool:
        return self.roles.filter(code=role_code).exists()
