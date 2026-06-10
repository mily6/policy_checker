from django.contrib import admin

from apps.system.models import DomainDictionaryEntry, SystemConfiguration


@admin.register(DomainDictionaryEntry)
class DomainDictionaryEntryAdmin(admin.ModelAdmin):
    list_display = ("dictionary", "code", "label", "is_active", "sort_order")
    list_filter = ("dictionary", "is_active")
    search_fields = ("code", "label", "description")


@admin.register(SystemConfiguration)
class SystemConfigurationAdmin(admin.ModelAdmin):
    list_display = ("key", "is_public", "updated_by", "updated_at")
    list_filter = ("is_public",)
    search_fields = ("key", "description")
