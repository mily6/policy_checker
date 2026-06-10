from django.contrib import admin

from apps.rules.models import Rule


@admin.register(Rule)
class RuleAdmin(admin.ModelAdmin):
    list_display = ("name", "policy_version", "severity", "enabled", "priority")
    list_filter = ("severity", "enabled", "condition_joiner")
    search_fields = ("name", "description", "reason")
