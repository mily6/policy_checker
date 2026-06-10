from django.contrib import admin

from apps.comments.models import RequestComment


@admin.register(RequestComment)
class RequestCommentAdmin(admin.ModelAdmin):
    list_display = ("request", "author", "visibility", "created_at")
    list_filter = ("visibility", "created_at")
    search_fields = ("request__title", "author__username", "body")
    readonly_fields = ("created_at", "updated_at")
