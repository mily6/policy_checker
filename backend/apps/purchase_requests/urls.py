from rest_framework.routers import DefaultRouter

from apps.purchase_requests.views import PurchaseRequestViewSet

router = DefaultRouter()
router.register("requests", PurchaseRequestViewSet, basename="purchase-request")

urlpatterns = router.urls
