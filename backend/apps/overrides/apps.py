from django.apps import AppConfig


class OverridesConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.overrides"
    verbose_name = "Manual overrides"
