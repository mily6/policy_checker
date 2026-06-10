from django.conf import settings
from django.db import models

from apps.common.choices import AttachmentType
from apps.common.models import TimeStampedModel


class RequestAttachment(TimeStampedModel):
    request = models.ForeignKey(
        "purchase_requests.PurchaseRequest",
        on_delete=models.CASCADE,
        related_name="attachments",
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="uploaded_request_attachments",
    )
    attachment_type = models.CharField(
        max_length=32,
        choices=AttachmentType.choices,
        default=AttachmentType.OTHER,
    )
    file = models.FileField(upload_to="request_attachments/%Y/%m/%d/")
    original_filename = models.CharField(max_length=255)
    content_type = models.CharField(max_length=120, blank=True)
    size_bytes = models.PositiveBigIntegerField(default=0)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["request", "attachment_type"])]

    def __str__(self) -> str:
        return self.original_filename
