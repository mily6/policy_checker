from drf_spectacular.utils import extend_schema
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.dashboard.serializers import DashboardSummarySerializer
from apps.dashboard.services import build_dashboard_summary
from apps.users.models import RoleCode
from apps.users.permissions import has_any_role


class DashboardPermission(BasePermission):
    def has_permission(self, request, view) -> bool:
        return has_any_role(
            request.user,
            RoleCode.REVIEWER,
            RoleCode.POLICY_OWNER,
            RoleCode.POLICY_APPROVER,
        )


class DashboardSummaryView(APIView):
    permission_classes = [DashboardPermission]

    @extend_schema(responses=DashboardSummarySerializer)
    def get(self, request):
        serializer = DashboardSummarySerializer(build_dashboard_summary(request.user))
        return Response(serializer.data)
