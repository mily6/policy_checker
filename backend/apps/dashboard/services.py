from collections import Counter
from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone

from apps.common.choices import Decision, PolicyStatus, RequestStatus, Urgency
from apps.evaluations.models import PolicyEvaluation, PolicyEvaluationRuleMatch
from apps.policies.models import Policy, PolicyVersion
from apps.purchase_requests.models import PurchaseRequest
from apps.purchase_requests.services import get_missing_submit_fields
from apps.rules.models import Rule
from apps.users.models import RoleCode
from apps.users.permissions import has_any_role, is_admin_user


def build_dashboard_summary(user) -> dict:
    now = timezone.now()
    visible_requests = get_visible_request_queryset(user)
    policy_summary = build_policy_dashboard_summary(user, now)
    total_requests = visible_requests.count()
    created_last_7_days = visible_requests.filter(
        created_at__gte=now - timedelta(days=7)
    ).count()
    auto_approved = visible_requests.filter(status=RequestStatus.AUTO_APPROVED).count()
    needs_review = visible_requests.filter(status=RequestStatus.IN_REVIEW).count()
    rejected = visible_requests.filter(status=RequestStatus.REJECTED).count()
    high_urgency_review = visible_requests.filter(
        status=RequestStatus.IN_REVIEW,
        urgency__in=(Urgency.HIGH, Urgency.EMERGENCY),
    ).count()
    missing_information = visible_requests.filter(
        status=RequestStatus.NEEDS_INFORMATION
    ).count()
    automation_rate = (
        round((auto_approved / total_requests) * 100) if total_requests else 0
    )
    average_decision_time_hours = get_average_decision_time_hours(visible_requests)
    top_missing_fields = get_top_missing_fields(visible_requests)
    top_missing_field = top_missing_fields[0] if top_missing_fields else None
    top_fired_rules = get_top_fired_rules(visible_requests)

    return {
        "generated_at": now,
        "scope": "visible_requests",
        "total_requests": total_requests,
        "created_last_7_days": created_last_7_days,
        "auto_approved": auto_approved,
        "automation_rate": automation_rate,
        "needs_review": needs_review,
        "rejected": rejected,
        "high_urgency_review": high_urgency_review,
        "missing_information": missing_information,
        "average_decision_time_hours": average_decision_time_hours,
        "top_missing_field": top_missing_field,
        "top_missing_fields": top_missing_fields,
        "top_fired_rules": top_fired_rules,
        **policy_summary,
        "cards": [
            {
                "label": "Created requests",
                "value": str(total_requests),
                "trend": f"+{created_last_7_days} last 7 days",
                "tone": "blue",
            },
            {
                "label": "Auto approved",
                "value": str(auto_approved),
                "trend": f"{automation_rate}% automation",
                "tone": "green",
            },
            {
                "label": "Needs review",
                "value": str(needs_review),
                "trend": f"{high_urgency_review} high urgency",
                "tone": "amber",
            },
            {
                "label": "Missing info",
                "value": str(missing_information),
                "trend": get_missing_information_trend(top_missing_field),
                "tone": "red",
            },
            {
                "label": "Rejected",
                "value": str(rejected),
                "trend": "manual or deterministic rejects",
                "tone": "red",
            },
            {
                "label": "Avg decision time",
                "value": format_average_decision_time(average_decision_time_hours),
                "trend": "submission to evaluation",
                "tone": "blue",
            },
        ],
    }


def build_policy_dashboard_summary(user, now) -> dict:
    visible_policies = get_visible_policy_queryset(user)
    visible_summary = build_policy_queryset_summary(visible_policies, now)
    global_summary = build_policy_queryset_summary(Policy.objects.all(), now)

    return {
        **visible_summary,
        "global_total_policies": global_summary["total_policies"],
        "global_policies_created_last_7_days": global_summary[
            "policies_created_last_7_days"
        ],
        "global_draft_policy_versions": global_summary["draft_policy_versions"],
        "global_policy_versions_in_review": global_summary[
            "policy_versions_in_review"
        ],
        "global_published_policy_versions": global_summary[
            "published_policy_versions"
        ],
        "global_archived_policy_versions": global_summary["archived_policy_versions"],
        "global_total_rules": global_summary["total_rules"],
        "global_enabled_rules": global_summary["enabled_rules"],
        "global_policy_cards": global_summary["policy_cards"],
    }


def build_policy_queryset_summary(visible_policies, now) -> dict:
    visible_versions = PolicyVersion.objects.filter(policy__in=visible_policies)
    visible_rules = Rule.objects.filter(policy_version__policy__in=visible_policies)
    total_policies = visible_policies.count()
    policies_created_last_7_days = visible_policies.filter(
        created_at__gte=now - timedelta(days=7)
    ).count()
    draft_versions = visible_versions.filter(status=PolicyStatus.DRAFT).count()
    in_review_versions = visible_versions.filter(status=PolicyStatus.IN_REVIEW).count()
    published_versions = visible_versions.filter(status=PolicyStatus.PUBLISHED).count()
    archived_versions = visible_versions.filter(status=PolicyStatus.ARCHIVED).count()
    enabled_rules = visible_rules.filter(enabled=True).count()
    total_rules = visible_rules.count()

    return {
        "total_policies": total_policies,
        "policies_created_last_7_days": policies_created_last_7_days,
        "draft_policy_versions": draft_versions,
        "policy_versions_in_review": in_review_versions,
        "published_policy_versions": published_versions,
        "archived_policy_versions": archived_versions,
        "total_rules": total_rules,
        "enabled_rules": enabled_rules,
        "policy_cards": [
            {
                "label": "Policies",
                "value": str(total_policies),
                "trend": f"+{policies_created_last_7_days} last 7 days",
                "tone": "blue",
            },
            {
                "label": "Draft versions",
                "value": str(draft_versions),
                "trend": "editable rule scope",
                "tone": "amber",
            },
            {
                "label": "In review",
                "value": str(in_review_versions),
                "trend": "waiting for approval",
                "tone": "amber",
            },
            {
                "label": "Published versions",
                "value": str(published_versions),
                "trend": "active policy logic",
                "tone": "green",
            },
            {
                "label": "Rule definitions",
                "value": str(total_rules),
                "trend": f"{enabled_rules} enabled",
                "tone": "blue",
            },
            {
                "label": "Archived versions",
                "value": str(archived_versions),
                "trend": "retained history",
                "tone": "red",
            },
        ],
    }


def get_visible_policy_queryset(user):
    queryset = Policy.objects.all()
    if is_admin_user(user) or has_any_role(user, RoleCode.POLICY_APPROVER):
        return queryset
    if has_any_role(user, RoleCode.POLICY_OWNER):
        return queryset.filter(owner=user)

    return queryset.none()


def get_visible_request_queryset(user):
    queryset = PurchaseRequest.objects.all()
    if is_admin_user(user) or has_any_role(
        user,
        RoleCode.REVIEWER,
        RoleCode.POLICY_OWNER,
    ):
        return queryset
    if has_any_role(user, RoleCode.REQUESTER):
        return queryset.filter(
            Q(requester=user) | Q(business_owner=user) | Q(budget_owner=user)
        ).distinct()

    return queryset.none()


def get_top_missing_fields(visible_requests, limit: int = 5) -> list[str]:
    missing_fields = Counter()
    request_ids = list(visible_requests.values_list("id", flat=True))
    seen_request_ids = set()

    for evaluation in PolicyEvaluation.objects.filter(
        request_id__in=request_ids,
        decision=Decision.MISSING_INFORMATION,
    ).order_by("request_id", "-evaluated_at"):
        if evaluation.request_id in seen_request_ids:
            continue

        seen_request_ids.add(evaluation.request_id)
        missing_fields.update(evaluation.result_snapshot.get("missing_fields", []))

    if not missing_fields:
        missing_info_requests = visible_requests.filter(
            status=RequestStatus.NEEDS_INFORMATION
        )
        for purchase_request in missing_info_requests:
            missing_fields.update(get_missing_submit_fields(purchase_request))

    if not missing_fields:
        return []

    return [
        format_missing_field(field)
        for field, _count in missing_fields.most_common(limit)
    ]


def get_average_decision_time_hours(visible_requests) -> float | None:
    durations = []
    for purchase_request in visible_requests.exclude(
        submitted_at__isnull=True,
    ).exclude(last_evaluated_at__isnull=True):
        duration = purchase_request.last_evaluated_at - purchase_request.submitted_at
        if duration.total_seconds() >= 0:
            durations.append(duration.total_seconds())

    if not durations:
        return None

    return round(sum(durations) / len(durations) / 3600, 1)


def format_average_decision_time(value: float | None) -> str:
    if value is None:
        return "n/a"

    return f"{value:g}h"


def get_missing_information_trend(top_missing_field: str | None) -> str:
    if top_missing_field is None:
        return "No missing fields"

    return f"{top_missing_field} most common"


def format_missing_field(field_name: str) -> str:
    words = field_name.replace("-", "_").split("_")
    formatted_words = []
    for index, word in enumerate(words):
        if word.lower() == "dpa":
            formatted_words.append("DPA")
        elif index == 0:
            formatted_words.append(word.capitalize())
        else:
            formatted_words.append(word)

    return " ".join(formatted_words)


def get_top_fired_rules(visible_requests, limit: int = 5) -> list[dict]:
    return list(
        PolicyEvaluationRuleMatch.objects.filter(
            evaluation__request__in=visible_requests,
            matched=True,
        )
        .values("rule_name")
        .annotate(fired_count=Count("id"))
        .order_by("-fired_count", "rule_name")[:limit]
    )
