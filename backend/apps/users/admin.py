from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from apps.users.models import Role, User


@admin.register(Role)
class RoleAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "created_at", "updated_at")
    search_fields = ("code", "name")


@admin.register(User)
class PolicyCheckerUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("Policy Checker", {"fields": ("roles",)}),)
    filter_horizontal = UserAdmin.filter_horizontal + ("roles",)
    list_display = ("username", "email", "is_staff", "is_active")
    search_fields = ("username", "email", "first_name", "last_name")
