from django.contrib.auth import login as auth_login
from django.contrib.auth import logout as auth_logout
from django.db.models import Count
from django.middleware.csrf import get_token
from drf_spectacular.utils import extend_schema
from rest_framework import status, viewsets
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit.models import AuditEvent
from apps.audit.services import build_audit_changes, normalize_audit_value
from apps.users.models import Role, User
from apps.users.permissions import AdminOnlyPermission
from apps.users.serializers import (
    AdminUserSerializer,
    LoginResponseSerializer,
    LoginSerializer,
    RoleSerializer,
    UserOptionSerializer,
)


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses=UserOptionSerializer)
    def get(self, request):
        return Response(UserOptionSerializer(request.user).data)


class LoginView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(request=LoginSerializer, responses=LoginResponseSerializer)
    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        auth_login(request, user)
        get_token(request)

        return Response({"user": UserOptionSerializer(user).data})


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(request=None, responses={204: None})
    def post(self, request):
        auth_logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class UserOptionListView(ListAPIView):
    permission_classes = [IsAuthenticated]
    pagination_class = None
    serializer_class = UserOptionSerializer

    def get_queryset(self):
        return User.objects.filter(is_active=True).prefetch_related("roles").order_by(
            "username"
        )


class AdminUserViewSet(viewsets.ModelViewSet):
    permission_classes = [AdminOnlyPermission]
    serializer_class = AdminUserSerializer
    queryset = User.objects.prefetch_related("roles").all()

    def get_queryset(self):
        queryset = super().get_queryset()
        params = self.request.query_params

        is_active = params.get("is_active")
        if is_active in {"true", "false"}:
            queryset = queryset.filter(is_active=is_active == "true")

        role = params.get("role")
        if role:
            queryset = queryset.filter(roles__code=role)

        search = params.get("search")
        if search:
            queryset = queryset.filter(username__icontains=search)

        return queryset.distinct().order_by("username")

    def perform_create(self, serializer):
        user = serializer.save()
        AuditEvent.objects.create(
            actor=self.request.user,
            action="ADMIN_USER_CREATED",
            resource_type="User",
            resource_id=user.id,
            metadata=normalize_audit_value(get_user_audit_values(user)),
        )

    def perform_update(self, serializer):
        previous_values = get_user_audit_values(serializer.instance)
        user = serializer.save()
        changes = build_audit_changes(previous_values, get_user_audit_values(user))
        if changes:
            AuditEvent.objects.create(
                actor=self.request.user,
                action="ADMIN_USER_UPDATED",
                resource_type="User",
                resource_id=user.id,
                metadata=normalize_audit_value({"changes": changes}),
            )

    def perform_destroy(self, instance):
        AuditEvent.objects.create(
            actor=self.request.user,
            action="ADMIN_USER_DELETED",
            resource_type="User",
            resource_id=instance.id,
            metadata=normalize_audit_value(get_user_audit_values(instance)),
        )
        instance.delete()


class RoleViewSet(viewsets.ModelViewSet):
    permission_classes = [AdminOnlyPermission]
    serializer_class = RoleSerializer
    queryset = Role.objects.annotate(users_count=Count("users")).all()

    def perform_create(self, serializer):
        role = serializer.save()
        create_role_audit_event("ADMIN_ROLE_CREATED", role, self.request.user)

    def perform_update(self, serializer):
        previous_values = get_role_audit_values(serializer.instance)
        role = serializer.save()
        changes = build_audit_changes(previous_values, get_role_audit_values(role))
        if changes:
            create_role_audit_event(
                "ADMIN_ROLE_UPDATED",
                role,
                self.request.user,
                {"changes": changes},
            )

    def destroy(self, request, *args, **kwargs):
        role = self.get_object()
        if role.users.exists():
            return Response(
                {"detail": "Cannot delete a role assigned to users."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return super().destroy(request, *args, **kwargs)

    def perform_destroy(self, instance):
        create_role_audit_event("ADMIN_ROLE_DELETED", instance, self.request.user)
        instance.delete()


def get_user_audit_values(user: User) -> dict:
    return {
        "username": user.username,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "is_active": user.is_active,
        "is_staff": user.is_staff,
        "role_codes": list(user.roles.order_by("code").values_list("code", flat=True)),
    }


def get_role_audit_values(role: Role) -> dict:
    return {
        "code": role.code,
        "name": role.name,
        "description": role.description,
    }


def create_role_audit_event(
    action_name: str,
    role: Role,
    actor,
    metadata: dict | None = None,
) -> None:
    AuditEvent.objects.create(
        actor=actor,
        action=action_name,
        resource_type="Role",
        resource_id=role.id,
        metadata=normalize_audit_value(
            {**get_role_audit_values(role), **(metadata or {})}
        ),
    )
