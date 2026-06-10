from django.urls import path
from rest_framework.routers import DefaultRouter

from apps.system.views import (
    DomainDictionaryEntryViewSet,
    SystemConfigurationViewSet,
    health_check,
)

router = DefaultRouter()
router.register(
    "admin/domain-dictionaries",
    DomainDictionaryEntryViewSet,
    basename="admin-domain-dictionary",
)
router.register(
    "admin/system-configuration",
    SystemConfigurationViewSet,
    basename="admin-system-configuration",
)

urlpatterns = [
    path("health/", health_check, name="api-health"),
] + router.urls
