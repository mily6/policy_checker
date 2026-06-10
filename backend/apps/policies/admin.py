from django.contrib import admin

from apps.policies.models import Policy, PolicyVersion


class PolicyVersionInline(admin.TabularInline):
    model = PolicyVersion
    extra = 0
    fields = ("version_number", "status", "effective_from", "effective_to", "author")


@admin.register(Policy)
class PolicyAdmin(admin.ModelAdmin):
    list_display = ("name", "domain", "status", "owner", "current_version")
    list_filter = ("domain", "status")
    search_fields = ("name", "description")
    inlines = [PolicyVersionInline]


@admin.register(PolicyVersion)
class PolicyVersionAdmin(admin.ModelAdmin):
    list_display = ("policy", "version_number", "status", "effective_from")
    list_filter = ("status", "policy__domain")
    search_fields = ("policy__name", "change_summary")
