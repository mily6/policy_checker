from rest_framework.routers import DefaultRouter

from apps.rules.views import RuleViewSet

router = DefaultRouter()
router.register("rules", RuleViewSet, basename="rule")

urlpatterns = router.urls
