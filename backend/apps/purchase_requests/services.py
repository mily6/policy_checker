from decimal import Decimal
from typing import Any

from django.db import transaction
from django.utils import timezone

from apps.audit.models import AuditEvent
from apps.comments.models import RequestComment
from apps.common.choices import AttachmentType, Decision, RequestStatus
from apps.overrides.models import ManualOverride
from apps.purchase_requests.models import PurchaseRequest

EDITABLE_STATUSES = {
    RequestStatus.DRAFT,
    RequestStatus.NEEDS_INFORMATION,
}

SUBMIT_ALLOWED_STATUSES = {
    RequestStatus.DRAFT,
    RequestStatus.NEEDS_INFORMATION,
}

REVIEW_ALLOWED_STATUSES = {
    RequestStatus.IN_REVIEW,
}

REVIEW_ACTION_OUTCOMES = {
    "APPROVE": (Decision.APPROVED, RequestStatus.APPROVED),
    "APPROVE_WITH_EXCEPTION": (
        Decision.APPROVED,
        RequestStatus.APPROVED_WITH_EXCEPTION,
    ),
    "REJECT": (Decision.REJECTED, RequestStatus.REJECTED),
    "REQUEST_INFORMATION": (
        Decision.MISSING_INFORMATION,
        RequestStatus.NEEDS_INFORMATION,
    ),
}

REQUIRED_SUBMIT_FIELDS = [
    "title",
    "description",
    "type",
    "category",
    "annual_cost",
    "currency",
    "department",
    "business_owner",
    "vendor_name",
    "vendor_country",
    "urgency",
    "justification",
]

PERSONAL_DATA_REQUIRED_FIELDS = [
    "data_categories",
    "has_dpa",
    "personal_data_transfer_outside_eea",
]


class RequestNotEditableError(ValueError):
    pass


class RequestSubmitError(ValueError):
    def __init__(self, message: str, missing_fields: list[str] | None = None):
        self.missing_fields = missing_fields or []
        super().__init__(message)


class RequestReviewError(ValueError):
    pass


def ensure_request_is_editable(purchase_request: PurchaseRequest) -> None:
    if purchase_request.status not in EDITABLE_STATUSES:
        raise RequestNotEditableError(
            f"Request in status {purchase_request.status} cannot be edited."
        )


@transaction.atomic
def submit_purchase_request(
    purchase_request: PurchaseRequest,
    submitted_by=None,
) -> PurchaseRequest:
    if purchase_request.status not in SUBMIT_ALLOWED_STATUSES:
        raise RequestSubmitError(
            f"Request in status {purchase_request.status} cannot be submitted."
        )

    missing_fields = get_missing_submit_fields(purchase_request)
    if missing_fields:
        raise RequestSubmitError(
            "Request cannot be submitted because required fields are missing.",
            missing_fields=missing_fields,
        )

    previous_status = purchase_request.status
    purchase_request.status = RequestStatus.SUBMITTED
    purchase_request.submitted_at = timezone.now()
    purchase_request.input_data = build_request_input_data(purchase_request)
    purchase_request.save(
        update_fields=["status", "submitted_at", "input_data", "updated_at"]
    )

    from apps.evaluations.services import (  # noqa: PLC0415
        create_submission_audit_event,
        evaluate_purchase_request,
    )

    create_submission_audit_event(purchase_request, submitted_by, previous_status)
    evaluate_purchase_request(purchase_request, evaluated_by=submitted_by)

    return purchase_request


@transaction.atomic
def review_purchase_request(
    purchase_request: PurchaseRequest,
    *,
    action: str,
    comment: str,
    reason: str,
    visibility: str,
    reviewed_by,
    approved_by=None,
    attachment=None,
) -> PurchaseRequest:
    if purchase_request.status not in REVIEW_ALLOWED_STATUSES:
        raise RequestReviewError(
            f"Request in status {purchase_request.status} cannot be reviewed."
        )

    if action not in REVIEW_ACTION_OUTCOMES:
        raise RequestReviewError(f"Unsupported review action: {action}.")

    if attachment is not None and attachment.request_id != purchase_request.id:
        raise RequestReviewError(
            "Override attachment must belong to the reviewed request."
        )

    previous_status = purchase_request.status
    previous_decision = purchase_request.decision or Decision.REQUIRES_REVIEW
    new_decision, new_status = REVIEW_ACTION_OUTCOMES[action]
    approved_by = approved_by or reviewed_by

    request_comment = RequestComment.objects.create(
        request=purchase_request,
        author=reviewed_by,
        visibility=visibility,
        body=comment,
    )
    latest_evaluation = purchase_request.evaluations.order_by("-evaluated_at").first()
    ManualOverride.objects.create(
        request=purchase_request,
        evaluation=latest_evaluation,
        original_decision=previous_decision,
        new_decision=new_decision,
        reason=reason or action,
        comment=comment,
        created_by=reviewed_by,
        approved_by=approved_by,
        attachment=attachment,
    )

    purchase_request.decision = new_decision
    purchase_request.status = new_status
    purchase_request.save(update_fields=["decision", "status", "updated_at"])

    AuditEvent.objects.create(
        actor=reviewed_by,
        action="REQUEST_REVIEWED",
        resource_type="PurchaseRequest",
        resource_id=purchase_request.id,
        request=purchase_request,
        metadata={
            "review_action": action,
            "previous_status": previous_status,
            "new_status": new_status,
            "previous_decision": previous_decision,
            "new_decision": new_decision,
            "comment_id": str(request_comment.id),
            "reason": reason or action,
            "approved_by_id": str(approved_by.id),
            "attachment_id": str(attachment.id) if attachment else None,
        },
    )

    return purchase_request


def get_missing_submit_fields(purchase_request: PurchaseRequest) -> list[str]:
    missing_fields = [
        field_name
        for field_name in REQUIRED_SUBMIT_FIELDS
        if is_missing(getattr(purchase_request, field_name))
    ]

    if purchase_request.processes_personal_data:
        missing_fields.extend(
            field_name
            for field_name in PERSONAL_DATA_REQUIRED_FIELDS
            if is_missing(getattr(purchase_request, field_name))
        )

    return missing_fields


def refresh_request_input_data(purchase_request: PurchaseRequest) -> PurchaseRequest:
    purchase_request.input_data = build_request_input_data(purchase_request)
    purchase_request.save(update_fields=["input_data", "updated_at"])
    return purchase_request


def build_request_input_data(purchase_request: PurchaseRequest) -> dict[str, Any]:
    attachment_data = build_attachment_input_data(purchase_request)
    return {
        "title": purchase_request.title,
        "description": purchase_request.description,
        "type": purchase_request.type,
        "category": purchase_request.category,
        "annual_cost": decimal_to_number(purchase_request.annual_cost),
        "currency": purchase_request.currency,
        "department": purchase_request.department,
        "vendor_name": purchase_request.vendor_name,
        "vendor_country": purchase_request.vendor_country,
        "vendor_risk": purchase_request.vendor_risk,
        "processes_personal_data": purchase_request.processes_personal_data,
        "data_categories": purchase_request.data_categories,
        "data_classification": purchase_request.data_classification,
        "has_dpa": purchase_request.has_dpa,
        "personal_data_transfer_outside_eea": (
            purchase_request.personal_data_transfer_outside_eea
        ),
        "security_questionnaire_required": (
            purchase_request.security_questionnaire_required
        ),
        **attachment_data,
        "urgency": purchase_request.urgency,
        "justification": purchase_request.justification,
    }


def build_attachment_input_data(purchase_request: PurchaseRequest) -> dict[str, Any]:
    attachments = list(purchase_request.attachments.all())
    attachment_types = [attachment.attachment_type for attachment in attachments]

    return {
        "attachment_types": attachment_types,
        "attachments": [
            {
                "id": str(attachment.id),
                "attachment_type": attachment.attachment_type,
                "original_filename": attachment.original_filename,
                "content_type": attachment.content_type,
                "size_bytes": attachment.size_bytes,
            }
            for attachment in attachments
        ],
        "dpa_document": AttachmentType.DPA in attachment_types,
        "security_questionnaire_document": (
            AttachmentType.SECURITY_QUESTIONNAIRE in attachment_types
        ),
        "vendor_assessment_document": AttachmentType.VENDOR_ASSESSMENT
        in attachment_types,
    }


def is_missing(value: Any) -> bool:
    return value is None or value == "" or value == [] or value == {}


def decimal_to_number(value: Decimal | None) -> float | None:
    if value is None:
        return None

    return float(value)
