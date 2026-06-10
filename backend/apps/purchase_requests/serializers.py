from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.attachments.models import RequestAttachment
from apps.common.choices import CommentVisibility
from apps.purchase_requests.models import PurchaseRequest
from apps.purchase_requests.services import get_missing_submit_fields


class UserSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ("id", "username", "email", "first_name", "last_name")


class PurchaseRequestSerializer(serializers.ModelSerializer):
    requester = UserSummarySerializer(read_only=True)
    business_owner = UserSummarySerializer(read_only=True)
    budget_owner = UserSummarySerializer(read_only=True)
    missing_submit_fields = serializers.SerializerMethodField()
    latest_evaluation = serializers.SerializerMethodField()

    class Meta:
        model = PurchaseRequest
        fields = (
            "id",
            "title",
            "description",
            "type",
            "category",
            "status",
            "decision",
            "annual_cost",
            "currency",
            "department",
            "requester",
            "business_owner",
            "budget_owner",
            "vendor_name",
            "vendor_country",
            "vendor_risk",
            "processes_personal_data",
            "data_categories",
            "data_classification",
            "has_dpa",
            "personal_data_transfer_outside_eea",
            "security_questionnaire_required",
            "urgency",
            "justification",
            "input_data",
            "submitted_at",
            "last_evaluated_at",
            "created_at",
            "updated_at",
            "missing_submit_fields",
            "latest_evaluation",
        )

    def get_missing_submit_fields(self, instance: PurchaseRequest) -> list[str]:
        return get_missing_submit_fields(instance)

    @extend_schema_field(serializers.DictField(allow_empty=True, allow_null=True))
    def get_latest_evaluation(self, instance: PurchaseRequest) -> dict | None:
        evaluation = instance.evaluations.order_by("-evaluated_at").first()
        if evaluation is None:
            return None

        return {
            "id": str(evaluation.id),
            "decision": evaluation.decision,
            "evaluated_at": evaluation.evaluated_at,
            "duration_ms": evaluation.duration_ms,
            "input_snapshot": evaluation.input_snapshot,
            "applied_policy_versions": evaluation.applied_policy_versions,
            "result_snapshot": evaluation.result_snapshot,
            "rule_matches": [
                {
                    "rule_name": rule_match.rule_name,
                    "matched": rule_match.matched,
                    "reason": rule_match.reason,
                    "missing_fields": rule_match.missing_fields,
                    "required_approvers": rule_match.required_approvers,
                    "risk_points": rule_match.risk_points,
                    "reason_codes": rule_match.reason_codes,
                    "priority": rule_match.priority,
                }
                for rule_match in evaluation.rule_matches.all()
            ],
        }


class PurchaseRequestWriteSerializer(serializers.ModelSerializer):
    business_owner_id = serializers.PrimaryKeyRelatedField(
        source="business_owner",
        queryset=get_user_model().objects.all(),
        required=False,
        allow_null=True,
    )
    budget_owner_id = serializers.PrimaryKeyRelatedField(
        source="budget_owner",
        queryset=get_user_model().objects.all(),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = PurchaseRequest
        fields = (
            "title",
            "description",
            "type",
            "category",
            "annual_cost",
            "currency",
            "department",
            "business_owner_id",
            "budget_owner_id",
            "vendor_name",
            "vendor_country",
            "vendor_risk",
            "processes_personal_data",
            "data_categories",
            "data_classification",
            "has_dpa",
            "personal_data_transfer_outside_eea",
            "security_questionnaire_required",
            "urgency",
            "justification",
        )
        extra_kwargs = {
            "title": {"required": True},
            "description": {"required": False},
            "type": {"required": False, "allow_null": True},
            "category": {"required": False, "allow_null": True},
            "annual_cost": {"required": False, "allow_null": True},
            "currency": {"required": False, "allow_null": True},
            "department": {"required": False},
            "vendor_name": {"required": False},
            "vendor_country": {"required": False},
            "urgency": {"required": False},
            "justification": {"required": False},
        }


class PurchaseRequestSubmitResponseSerializer(serializers.Serializer):
    detail = serializers.CharField()
    missing_fields = serializers.ListField(
        child=serializers.CharField(),
        required=False,
    )


class PurchaseRequestReviewSerializer(serializers.Serializer):
    action = serializers.ChoiceField(
        choices=(
            ("APPROVE", "Approve"),
            ("APPROVE_WITH_EXCEPTION", "Approve with exception"),
            ("REJECT", "Reject"),
            ("REQUEST_INFORMATION", "Request information"),
        )
    )
    comment = serializers.CharField()
    reason = serializers.CharField(required=False, allow_blank=True, max_length=255)
    approved_by_id = serializers.PrimaryKeyRelatedField(
        queryset=get_user_model().objects.all(),
        required=False,
        allow_null=True,
    )
    attachment_id = serializers.PrimaryKeyRelatedField(
        queryset=RequestAttachment.objects.all(),
        required=False,
        allow_null=True,
    )
    visibility = serializers.ChoiceField(
        choices=CommentVisibility.choices,
        default=CommentVisibility.PUBLIC,
    )
