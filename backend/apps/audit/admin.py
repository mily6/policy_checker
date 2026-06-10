from django.contrib import admin

from apps.audit.models import AuditEvent


@admin.register(AuditEvent)
class AuditEventAdmin(admin.ModelAdmin):
    list_display = ("action", "resource_type", "resource_id", "actor", "occurred_at")
    list_filter = ("action", "resource_type", "occurred_at")
    search_fields = ("action", "resource_type", "actor__username")
    readonly_fields = ("id", "occurred_at")
