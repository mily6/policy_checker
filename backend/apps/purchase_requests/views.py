from django.db.models import Q
from django.utils.dateparse import parse_date, parse_datetime
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response

from apps.attachments.models import RequestAttachment
from apps.attachments.serializers import (
    RequestAttachmentSerializer,
    RequestAttachmentWriteSerializer,
)
from apps.audit.models import AuditEvent
from apps.comments.models import RequestComment
from apps.comments.serializers import (
    RequestCommentSerializer,
    RequestCommentWriteSerializer,
)
from apps.common.choices import CommentVisibility, RequestStatus
from apps.evaluations.serializers import PolicyEvaluationSerializer
from apps.overrides.serializers import ManualOverrideSerializer
from apps.purchase_requests.models import PurchaseRequest
from apps.purchase_requests.serializers import (
    PurchaseRequestReviewSerializer,
    PurchaseRequestSerializer,
    PurchaseRequestWriteSerializer,
)
from apps.purchase_requests.services import (
    RequestNotEditableError,
    RequestReviewError,
    RequestSubmitError,
    ensure_request_is_editable,
    refresh_request_input_data,
    review_purchase_request,
    submit_purchase_request,
)
from apps.users.models import RoleCode
from apps.users.permissions import (
    PurchaseRequestPermission,
    has_any_role,
    is_admin_user,
    is_request_participant,
)


class PurchaseRequestViewSet(viewsets.ModelViewSet):
    permission_classes = [PurchaseRequestPermission]
    http_method_names = ["get", "post", "put", "patch", "head", "options"]
    queryset = PurchaseRequest.objects.select_related(
        "requester",
        "business_owner",
        "budget_owner",
    ).all()

    def get_serializer_class(self):
        if self.action in {"create", "update", "partial_update"}:
            return PurchaseRequestWriteSerializer

        return PurchaseRequestSerializer

    def get_queryset(self):
        queryset = restrict_requests_for_user(super().get_queryset(), self.request.user)
        params = self.request.query_params

        exact_filters = {
            "status": "status",
            "decision": "decision",
            "category": "category",
            "department": "department",
            "urgency": "urgency",
            "requester": "requester_id",
            "business_owner": "business_owner_id",
            "budget_owner": "budget_owner_id",
        }

        for query_param, model_field in exact_filters.items():
            value = params.get(query_param)
            if value:
                queryset = queryset.filter(**{model_field: value})

        vendor = params.get("vendor")
        if vendor:
            queryset = queryset.filter(vendor_name__icontains=vendor)

        missing_information = params.get("missing_information")
        if parse_bool(missing_information):
            queryset = queryset.filter(status=RequestStatus.NEEDS_INFORMATION)

        created_from = parse_date_param(params.get("created_from"))
        if created_from:
            queryset = queryset.filter(created_at__gte=created_from)

        created_to = parse_date_param(params.get("created_to"))
        if created_to:
            queryset = queryset.filter(created_at__lte=created_to)

        ordering = params.get("ordering")
        if ordering in ALLOWED_ORDERING_FIELDS:
            queryset = queryset.order_by(ordering)

        return queryset

    def perform_create(self, serializer):
        instance = serializer.save(requester=self.request.user)
        refresh_request_input_data(instance)

    def perform_update(self, serializer):
        ensure_request_is_editable(self.get_object())
        instance = serializer.save()
        refresh_request_input_data(instance)

    def create(self, request, *args, **kwargs):
        write_serializer = self.get_serializer(data=request.data)
        write_serializer.is_valid(raise_exception=True)
        self.perform_create(write_serializer)
        read_serializer = PurchaseRequestSerializer(
            write_serializer.instance,
            context=self.get_serializer_context(),
        )
        return Response(read_serializer.data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        write_serializer = self.get_serializer(
            instance,
            data=request.data,
            partial=partial,
        )
        write_serializer.is_valid(raise_exception=True)
        try:
            self.perform_update(write_serializer)
        except RequestNotEditableError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        read_serializer = PurchaseRequestSerializer(
            write_serializer.instance,
            context=self.get_serializer_context(),
        )
        return Response(read_serializer.data)

    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        purchase_request = self.get_object()
        try:
            submit_purchase_request(purchase_request, submitted_by=request.user)
        except RequestSubmitError as exc:
            payload = {"detail": str(exc)}
            if exc.missing_fields:
                payload["missing_fields"] = exc.missing_fields
            return Response(payload, status=status.HTTP_400_BAD_REQUEST)

        serializer = PurchaseRequestSerializer(
            purchase_request,
            context=self.get_serializer_context(),
        )
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def review(self, request, pk=None):
        purchase_request = self.get_object()
        serializer = PurchaseRequestReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            review_purchase_request(
                purchase_request,
                action=serializer.validated_data["action"],
                comment=serializer.validated_data["comment"],
                reason=serializer.validated_data.get("reason", ""),
                visibility=serializer.validated_data["visibility"],
                reviewed_by=request.user,
                approved_by=serializer.validated_data.get("approved_by_id"),
                attachment=serializer.validated_data.get("attachment_id"),
            )
        except RequestReviewError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        read_serializer = PurchaseRequestSerializer(
            purchase_request,
            context=self.get_serializer_context(),
        )
        return Response(read_serializer.data)

    @action(detail=True, methods=["get", "post"])
    def comments(self, request, pk=None):
        purchase_request = self.get_object()

        if request.method == "GET":
            comments = get_visible_comments(purchase_request, request.user)
            serializer = RequestCommentSerializer(comments, many=True)
            return Response(serializer.data)

        serializer = RequestCommentWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        visibility = serializer.validated_data["visibility"]
        if visibility == CommentVisibility.INTERNAL and not has_any_role(
            request.user,
            RoleCode.REVIEWER,
        ):
            return Response(
                {"detail": "Only reviewers can create internal comments."},
                status=status.HTTP_403_FORBIDDEN,
            )

        comment = RequestComment.objects.create(
            request=purchase_request,
            author=request.user,
            visibility=visibility,
            body=serializer.validated_data["body"],
        )
        AuditEvent.objects.create(
            actor=request.user,
            action="REQUEST_COMMENTED",
            resource_type="RequestComment",
            resource_id=comment.id,
            request=purchase_request,
            metadata={
                "comment_id": str(comment.id),
                "visibility": comment.visibility,
            },
        )

        read_serializer = RequestCommentSerializer(comment)
        return Response(read_serializer.data, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=["get", "post"],
        parser_classes=[MultiPartParser, FormParser],
    )
    def attachments(self, request, pk=None):
        purchase_request = self.get_object()

        if request.method == "GET":
            attachments = purchase_request.attachments.select_related(
                "uploaded_by"
            ).all()
            serializer = RequestAttachmentSerializer(attachments, many=True)
            return Response(serializer.data)

        serializer = RequestAttachmentWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        uploaded_file = serializer.validated_data["file"]
        attachment = RequestAttachment.objects.create(
            request=purchase_request,
            uploaded_by=request.user,
            attachment_type=serializer.validated_data["attachment_type"],
            file=uploaded_file,
            original_filename=uploaded_file.name,
            content_type=getattr(uploaded_file, "content_type", ""),
            size_bytes=uploaded_file.size,
            description=serializer.validated_data.get("description", ""),
        )
        AuditEvent.objects.create(
            actor=request.user,
            action="REQUEST_ATTACHMENT_ADDED",
            resource_type="RequestAttachment",
            resource_id=attachment.id,
            request=purchase_request,
            metadata={
                "attachment_id": str(attachment.id),
                "attachment_type": attachment.attachment_type,
                "original_filename": attachment.original_filename,
                "size_bytes": attachment.size_bytes,
            },
        )

        read_serializer = RequestAttachmentSerializer(attachment)
        return Response(read_serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["get"])
    def overrides(self, request, pk=None):
        purchase_request = self.get_object()
        overrides = purchase_request.manual_overrides.select_related(
            "attachment",
            "approved_by",
            "created_by",
            "evaluation",
        ).all()
        serializer = ManualOverrideSerializer(overrides, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["get"])
    def evaluations(self, request, pk=None):
        purchase_request = self.get_object()
        evaluations = purchase_request.evaluations.prefetch_related(
            "rule_matches"
        ).all()
        serializer = PolicyEvaluationSerializer(evaluations, many=True)
        return Response(serializer.data)


ALLOWED_ORDERING_FIELDS = {
    "created_at",
    "-created_at",
    "updated_at",
    "-updated_at",
    "annual_cost",
    "-annual_cost",
    "last_evaluated_at",
    "-last_evaluated_at",
}


def parse_bool(value: str | None) -> bool:
    if value is None:
        return False

    return value.lower() in {"1", "true", "yes", "on"}


def parse_date_param(value: str | None):
    if not value:
        return None

    return parse_datetime(value) or parse_date(value)


def restrict_requests_for_user(queryset, user):
    if is_admin_user(user) or has_any_role(user, RoleCode.REVIEWER, RoleCode.AUDITOR):
        return queryset
    if has_any_role(user, RoleCode.REQUESTER):
        return queryset.filter(
            Q(requester=user) | Q(business_owner=user) | Q(budget_owner=user)
        ).distinct()

    return queryset.none()


def get_visible_comments(purchase_request: PurchaseRequest, user):
    comments = purchase_request.comments.select_related("author")
    if is_admin_user(user) or has_any_role(user, RoleCode.REVIEWER, RoleCode.AUDITOR):
        return comments.all()

    if not is_request_participant(user, purchase_request):
        return comments.none()

    return comments.filter(visibility=CommentVisibility.PUBLIC)
