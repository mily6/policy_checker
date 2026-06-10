from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import SAFE_METHODS, BasePermission
from rest_framework.response import Response

from apps.audit.models import AuditEvent
from apps.audit.serializers import AuditEventSerializer
from apps.users.models import RoleCode
from apps.users.permissions import has_any_role


class AuditEventPermission(BasePermission):
    def has_permission(self, request, view) -> bool:
        if request.method not in SAFE_METHODS:
            return False

        return has_any_role(request.user, RoleCode.AUDITOR)


class AuditEventViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AuditEventSerializer
    permission_classes = [AuditEventPermission]
    queryset = AuditEvent.objects.select_related("actor", "request").all()

    def get_queryset(self):
        queryset = super().get_queryset()
        params = self.request.query_params

        exact_filters = {
            "action": "action",
            "resource_type": "resource_type",
            "resource_id": "resource_id",
            "request": "request_id",
            "actor": "actor_id",
        }

        for query_param, model_field in exact_filters.items():
            value = params.get(query_param)
            if value:
                queryset = queryset.filter(**{model_field: value})

        occurred_from = parse_date_param(params.get("occurred_from"))
        if occurred_from:
            queryset = queryset.filter(occurred_at__gte=occurred_from)

        occurred_to = parse_date_param(params.get("occurred_to"))
        if occurred_to:
            queryset = queryset.filter(occurred_at__lte=occurred_to)

        ordering = params.get("ordering")
        if ordering in {"occurred_at", "-occurred_at"}:
            queryset = queryset.order_by(ordering)

        return queryset

    @action(detail=False, methods=["get"], url_path="export")
    def export(self, request):
        serializer = self.get_serializer(self.get_queryset(), many=True)
        payload = {
            "generated_at": timezone.now(),
            "generated_by": str(request.user.id),
            "count": len(serializer.data),
            "results": serializer.data,
        }
        response = Response(payload)
        response["Content-Disposition"] = 'attachment; filename="audit-events.json"'
        return response


def parse_date_param(value: str | None):
    if not value:
        return None

    return parse_datetime(value) or parse_date(value)
