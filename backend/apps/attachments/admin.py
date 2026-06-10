from django.contrib import admin

from apps.attachments.models import RequestAttachment


@admin.register(RequestAttachment)
class RequestAttachmentAdmin(admin.ModelAdmin):
    list_display = (
        "original_filename",
        "request",
        "attachment_type",
        "uploaded_by",
        "size_bytes",
        "created_at",
    )
    list_filter = ("attachment_type", "created_at")
    search_fields = ("original_filename", "request__title")
    readonly_fields = ("created_at", "updated_at")
