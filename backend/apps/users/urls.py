from django.urls import path
from rest_framework.routers import DefaultRouter

from apps.users.views import (
    AdminUserViewSet,
    CurrentUserView,
    LoginView,
    LogoutView,
    RoleViewSet,
    UserOptionListView,
)

router = DefaultRouter()
router.register("admin/users", AdminUserViewSet, basename="admin-user")
router.register("admin/roles", RoleViewSet, basename="admin-role")

urlpatterns = [
    path("auth/me/", CurrentUserView.as_view(), name="current-user"),
    path("auth/login/", LoginView.as_view(), name="login"),
    path("auth/logout/", LogoutView.as_view(), name="logout"),
    path("users/", UserOptionListView.as_view(), name="user-options"),
] + router.urls
