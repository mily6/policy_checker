from django.contrib import admin

from apps.overrides.models import ManualOverride


@admin.register(ManualOverride)
class ManualOverrideAdmin(admin.ModelAdmin):
    list_display = (
        "request",
        "original_decision",
        "new_decision",
        "created_by",
        "approved_by",
        "created_at",
    )
    list_filter = ("original_decision", "new_decision", "created_at")
    search_fields = ("request__title", "reason", "comment")
    readonly_fields = ("created_at", "updated_at")
