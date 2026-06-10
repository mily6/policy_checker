from rest_framework.routers import DefaultRouter

from apps.policies.views import PolicyVersionViewSet, PolicyViewSet

router = DefaultRouter()
router.register("policies", PolicyViewSet, basename="policy")
router.register("policy-versions", PolicyVersionViewSet, basename="policy-version")

urlpatterns = router.urls
