from django.contrib import admin

from apps.purchase_requests.models import PurchaseRequest


@admin.register(PurchaseRequest)
class PurchaseRequestAdmin(admin.ModelAdmin):
    list_display = (
        "title",
        "vendor_name",
        "category",
        "annual_cost",
        "currency",
        "status",
        "decision",
        "created_at",
    )
    list_filter = ("status", "decision", "category", "urgency", "department")
    search_fields = ("title", "vendor_name", "department")
    readonly_fields = ("created_at", "updated_at", "last_evaluated_at")
