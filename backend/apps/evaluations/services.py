from time import perf_counter
from typing import Any

from django.db import transaction
from django.db.models import F, Q
from django.utils import timezone

from apps.audit.models import AuditEvent
from apps.common.choices import Decision, PolicyStatus, RequestStatus
from apps.evaluations.models import PolicyEvaluation, PolicyEvaluationRuleMatch
from apps.policies.models import PolicyVersion
from apps.purchase_requests.models import PurchaseRequest
from apps.rules.models import Rule
from apps.rules_engine import EvaluationResult, RuleResult, evaluate_policy

DECISION_TO_STATUS = {
    Decision.APPROVED: RequestStatus.AUTO_APPROVED,
    Decision.REQUIRES_REVIEW: RequestStatus.IN_REVIEW,
    Decision.MISSING_INFORMATION: RequestStatus.NEEDS_INFORMATION,
    Decision.REJECTED: RequestStatus.REJECTED,
}


@transaction.atomic
def evaluate_purchase_request(
    purchase_request: PurchaseRequest,
    evaluated_by=None,
) -> PolicyEvaluation:
    input_snapshot = dict(purchase_request.input_data)
    rules = list(get_active_rules())
    rule_payloads = [build_rule_payload(rule) for rule in rules]
    rule_by_id = {str(rule.id): rule for rule in rules}
    policy_version_by_id = {
        str(rule.policy_version_id): rule.policy_version for rule in rules
    }

    started_at = perf_counter()
    result = evaluate_policy(input_snapshot, rule_payloads)
    duration_ms = int((perf_counter() - started_at) * 1000)

    evaluation = PolicyEvaluation.objects.create(
        request=purchase_request,
        decision=result.decision,
        input_snapshot=input_snapshot,
        result_snapshot=result.to_dict(),
        applied_policy_versions=result.applied_policy_versions,
        evaluated_by=evaluated_by,
        duration_ms=duration_ms,
    )
    create_rule_matches(evaluation, result, rule_by_id, policy_version_by_id)
    update_request_from_evaluation(purchase_request, evaluation, result)
    create_evaluation_audit_event(purchase_request, evaluation, result, evaluated_by)

    return evaluation


def get_active_rules():
    now = timezone.now()
    active_versions = PolicyVersion.objects.select_related("policy").filter(
        status=PolicyStatus.PUBLISHED,
        policy__status=PolicyStatus.PUBLISHED,
        policy__current_version=F("pk"),
    )
    active_versions = active_versions.filter(
        Q(effective_from__isnull=True) | Q(effective_from__lte=now),
        Q(effective_to__isnull=True) | Q(effective_to__gt=now),
    )

    return (
        Rule.objects.select_related("policy_version__policy")
        .filter(policy_version__in=active_versions, enabled=True)
        .order_by("priority", "name")
    )


def build_rule_payload(rule: Rule) -> dict[str, Any]:
    return {
        "id": str(rule.id),
        "name": rule.name,
        "description": rule.description,
        "condition_joiner": rule.condition_joiner,
        "condition": rule.condition,
        "effect": rule.effect,
        "reason": rule.reason,
        "enabled": rule.enabled,
        "priority": rule.priority,
        "policy_name": rule.policy_version.policy.name,
        "policy_version": f"v{rule.policy_version.version_number}",
        "policy_version_id": str(rule.policy_version_id),
    }


def create_rule_matches(
    evaluation: PolicyEvaluation,
    result: EvaluationResult,
    rule_by_id: dict[str, Rule],
    policy_version_by_id: dict[str, PolicyVersion],
) -> None:
    rule_results = result.matched_rules + result.unmatched_rules
    PolicyEvaluationRuleMatch.objects.bulk_create(
        [
            build_rule_match(
                evaluation,
                rule_result,
                rule_by_id,
                policy_version_by_id,
            )
            for rule_result in rule_results
        ]
    )


def build_rule_match(
    evaluation: PolicyEvaluation,
    rule_result: RuleResult,
    rule_by_id: dict[str, Rule],
    policy_version_by_id: dict[str, PolicyVersion],
) -> PolicyEvaluationRuleMatch:
    applied_effects = rule_result.effects if rule_result.matched else []
    return PolicyEvaluationRuleMatch(
        evaluation=evaluation,
        rule=rule_by_id.get(rule_result.rule_id or ""),
        policy_version=policy_version_by_id.get(rule_result.policy_version_id or ""),
        rule_name=rule_result.rule_name,
        matched=rule_result.matched,
        effects=applied_effects,
        reason=rule_result.reason,
        facts=rule_result.facts,
        missing_fields=extract_effect_values(applied_effects, "REQUIRE_FIELD", "field"),
        required_approvers=extract_effect_values(
            applied_effects,
            "REQUIRE_REVIEW",
            "approver",
        ),
        risk_points=sum_effect_points(applied_effects),
        reason_codes=extract_effect_values(applied_effects, "ADD_REASON_CODE", "code"),
        rule_snapshot=rule_result.to_dict(),
        priority=rule_result.priority,
    )


def update_request_from_evaluation(
    purchase_request: PurchaseRequest,
    evaluation: PolicyEvaluation,
    result: EvaluationResult,
) -> None:
    decision = Decision(result.decision)
    purchase_request.decision = decision
    purchase_request.status = DECISION_TO_STATUS[decision]
    purchase_request.last_evaluated_at = evaluation.evaluated_at
    purchase_request.save(
        update_fields=["decision", "status", "last_evaluated_at", "updated_at"]
    )


def create_submission_audit_event(
    purchase_request: PurchaseRequest,
    actor,
    previous_status: str,
) -> None:
    AuditEvent.objects.create(
        actor=actor,
        action="REQUEST_SUBMITTED",
        resource_type="PurchaseRequest",
        resource_id=purchase_request.id,
        request=purchase_request,
        metadata={
            "previous_status": previous_status,
            "new_status": RequestStatus.SUBMITTED,
        },
    )


def create_evaluation_audit_event(
    purchase_request: PurchaseRequest,
    evaluation: PolicyEvaluation,
    result: EvaluationResult,
    actor,
) -> None:
    AuditEvent.objects.create(
        actor=actor,
        action="REQUEST_EVALUATED",
        resource_type="PolicyEvaluation",
        resource_id=evaluation.id,
        request=purchase_request,
        metadata={
            "decision": result.decision,
            "request_status": purchase_request.status,
            "missing_fields": result.missing_fields,
            "required_approvers": result.required_approvers,
            "applied_policy_versions": result.applied_policy_versions,
        },
    )


def extract_effect_values(
    effects: list[dict[str, Any]],
    effect_type: str,
    field_name: str,
) -> list[str]:
    values = []
    for effect in effects:
        if effect.get("type") == effect_type and effect.get(field_name):
            values.append(str(effect[field_name]))

    return values


def sum_effect_points(effects: list[dict[str, Any]]) -> int:
    return sum(
        int(effect.get("points", 0))
        for effect in effects
        if effect.get("type") == "ADD_RISK_POINTS"
    )
