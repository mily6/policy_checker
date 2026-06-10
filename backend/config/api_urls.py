from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

urlpatterns = [
    path("", include("apps.system.urls")),
    path("", include("apps.users.urls")),
    path("", include("apps.dashboard.urls")),
    path("", include("apps.audit.urls")),
    path("", include("apps.purchase_requests.urls")),
    path("", include("apps.policies.urls")),
    path("", include("apps.rules.urls")),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
]
