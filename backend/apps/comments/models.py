from django.conf import settings
from django.db import models

from apps.common.choices import CommentVisibility
from apps.common.models import TimeStampedModel


class RequestComment(TimeStampedModel):
    request = models.ForeignKey(
        "purchase_requests.PurchaseRequest",
        on_delete=models.CASCADE,
        related_name="comments",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="request_comments",
    )
    visibility = models.CharField(
        max_length=16,
        choices=CommentVisibility.choices,
        default=CommentVisibility.PUBLIC,
        db_index=True,
    )
    body = models.TextField()

    class Meta:
        ordering = ["created_at"]
        indexes = [models.Index(fields=["request", "visibility"])]

    def __str__(self) -> str:
        return f"{self.author} on {self.request_id}"
