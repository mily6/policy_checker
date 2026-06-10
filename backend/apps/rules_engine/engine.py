from __future__ import annotations

from collections.abc import Iterable, Mapping
from dataclasses import asdict, dataclass, field
from decimal import Decimal
from typing import Any

from apps.rules_engine.exceptions import UnsupportedEffectError
from apps.rules_engine.operators import evaluate_operator

APPROVED = "APPROVED"
REQUIRES_REVIEW = "REQUIRES_REVIEW"
REJECTED = "REJECTED"
MISSING_INFORMATION = "MISSING_INFORMATION"

SUPPORTED_EFFECTS = {
    "APPROVE",
    "REQUIRE_REVIEW",
    "REJECT",
    "REQUIRE_FIELD",
    "ADD_RISK_POINTS",
    "ADD_REASON_CODE",
}

DECISION_PRIORITY = {
    APPROVED: 0,
    REQUIRES_REVIEW: 1,
    MISSING_INFORMATION: 2,
    REJECTED: 3,
}


@dataclass(frozen=True)
class ConditionResult:
    field: str
    operator: str
    expected: Any
    actual: Any
    matched: bool


@dataclass(frozen=True)
class RuleResult:
    rule_id: str | None
    rule_name: str
    matched: bool
    reason: str
    effects: list[dict[str, Any]]
    facts: dict[str, Any]
    condition_results: list[ConditionResult]
    priority: int
    policy_name: str | None = None
    policy_version: str | None = None
    policy_version_id: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return to_json_compatible(asdict(self))


@dataclass(frozen=True)
class EvaluationResult:
    decision: str
    matched_rules: list[RuleResult]
    unmatched_rules: list[RuleResult]
    missing_fields: list[str] = field(default_factory=list)
    required_approvers: list[str] = field(default_factory=list)
    reasons: list[str] = field(default_factory=list)
    next_steps: list[str] = field(default_factory=list)
    reason_codes: list[str] = field(default_factory=list)
    risk_points: int = 0
    facts: dict[str, Any] = field(default_factory=dict)
    applied_policy_versions: list[dict[str, str]] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return to_json_compatible(asdict(self))


def evaluate_policy(
    input_data: Mapping[str, Any],
    rules: Iterable[Mapping[str, Any]],
) -> EvaluationResult:
    rule_results = [
        evaluate_rule(input_data, rule)
        for rule in sorted_enabled_rules(rules)
    ]
    matched_rules = [result for result in rule_results if result.matched]
    unmatched_rules = [result for result in rule_results if not result.matched]
    aggregated = aggregate_effects(matched_rules)
    applied_rules = [result for result in matched_rules if result.effects]

    return EvaluationResult(
        decision=aggregated["decision"],
        matched_rules=matched_rules,
        unmatched_rules=unmatched_rules,
        missing_fields=aggregated["missing_fields"],
        required_approvers=aggregated["required_approvers"],
        reasons=unique_preserve_order(
            [result.reason for result in applied_rules if result.reason]
        ),
        next_steps=aggregated["next_steps"],
        reason_codes=aggregated["reason_codes"],
        risk_points=aggregated["risk_points"],
        facts=collect_facts(matched_rules),
        applied_policy_versions=collect_policy_versions(rule_results),
    )


def evaluate_rule(
    input_data: Mapping[str, Any],
    rule: Mapping[str, Any],
) -> RuleResult:
    conditions = extract_conditions(rule)
    condition_results = [evaluate_condition(input_data, item) for item in conditions]
    joiner = str(rule.get("condition_joiner", "ALL")).upper()

    if joiner == "ALL":
        matched = all(result.matched for result in condition_results)
    elif joiner == "ANY":
        matched = any(result.matched for result in condition_results)
    else:
        raise ValueError(f"Unsupported condition joiner: {joiner}")

    return RuleResult(
        rule_id=string_or_none(rule.get("id")),
        rule_name=str(rule.get("name", "Unnamed rule")),
        matched=matched,
        reason=str(rule.get("reason", "")),
        effects=filter_applicable_effects(
            normalize_effects(rule.get("effect", [])),
            input_data,
        ),
        facts={result.field: result.actual for result in condition_results},
        condition_results=condition_results,
        priority=int(rule.get("priority", 100)),
        policy_name=string_or_none(rule.get("policy_name")),
        policy_version=string_or_none(rule.get("policy_version")),
        policy_version_id=string_or_none(rule.get("policy_version_id")),
    )


def evaluate_condition(
    input_data: Mapping[str, Any],
    condition: Mapping[str, Any],
) -> ConditionResult:
    field_name = str(condition["field"])
    operator = str(condition["operator"])
    expected = condition.get("value")
    actual = get_field_value(input_data, field_name)

    return ConditionResult(
        field=field_name,
        operator=operator,
        expected=expected,
        actual=actual,
        matched=evaluate_operator(actual, operator, expected),
    )


def sorted_enabled_rules(
    rules: Iterable[Mapping[str, Any]],
) -> list[Mapping[str, Any]]:
    enabled_rules = [rule for rule in rules if rule.get("enabled", True)]
    return sorted(enabled_rules, key=lambda item: int(item.get("priority", 100)))


def extract_conditions(rule: Mapping[str, Any]) -> list[Mapping[str, Any]]:
    condition = rule.get("condition", {})
    if isinstance(condition, Mapping):
        conditions = condition.get("conditions", [])
    else:
        conditions = condition

    return list(conditions)


def normalize_effects(effect: Any) -> list[dict[str, Any]]:
    effects = effect if isinstance(effect, list) else [effect]
    normalized = []

    for item in effects:
        if not isinstance(item, Mapping):
            raise UnsupportedEffectError("Rule effects must be mapping objects.")

        effect_type = str(item.get("type", ""))
        if effect_type not in SUPPORTED_EFFECTS:
            raise UnsupportedEffectError(f"Unsupported effect: {effect_type}")

        normalized.append(dict(item))

    return normalized


def filter_applicable_effects(
    effects: list[dict[str, Any]],
    input_data: Mapping[str, Any],
) -> list[dict[str, Any]]:
    applicable_effects = []
    for effect in effects:
        if effect.get("type") == "REQUIRE_FIELD":
            field_name = str(effect.get("field", ""))
            field_value = get_field_value(input_data, field_name)
            if field_name and not is_missing_value(field_value):
                continue

        applicable_effects.append(effect)

    return applicable_effects


def aggregate_effects(matched_rules: list[RuleResult]) -> dict[str, Any]:
    decision = APPROVED
    missing_fields: list[str] = []
    required_approvers: list[str] = []
    next_steps: list[str] = []
    reason_codes: list[str] = []
    risk_points = 0

    for rule_result in matched_rules:
        for effect in rule_result.effects:
            effect_type = effect["type"]
            if effect_type == "APPROVE":
                decision = max_decision(decision, APPROVED)
            elif effect_type == "REQUIRE_REVIEW":
                decision = max_decision(decision, REQUIRES_REVIEW)
                append_if_present(required_approvers, effect.get("approver"))
                append_if_present(next_steps, effect.get("next_step"))
            elif effect_type == "REJECT":
                decision = max_decision(decision, REJECTED)
                append_if_present(next_steps, effect.get("next_step"))
            elif effect_type == "REQUIRE_FIELD":
                decision = max_decision(decision, MISSING_INFORMATION)
                append_if_present(missing_fields, effect.get("field"))
                append_if_present(next_steps, effect.get("next_step"))
            elif effect_type == "ADD_RISK_POINTS":
                risk_points += int(effect.get("points", 0))
            elif effect_type == "ADD_REASON_CODE":
                append_if_present(reason_codes, effect.get("code"))

    return {
        "decision": decision,
        "missing_fields": unique_preserve_order(missing_fields),
        "required_approvers": unique_preserve_order(required_approvers),
        "next_steps": unique_preserve_order(next_steps),
        "reason_codes": unique_preserve_order(reason_codes),
        "risk_points": risk_points,
    }


def max_decision(current: str, candidate: str) -> str:
    if DECISION_PRIORITY[candidate] > DECISION_PRIORITY[current]:
        return candidate

    return current


def is_missing_value(value: Any) -> bool:
    return value is None or value is False or value == "" or value == [] or value == {}


def collect_facts(rule_results: list[RuleResult]) -> dict[str, Any]:
    facts = {}
    for rule_result in rule_results:
        facts.update(rule_result.facts)

    return facts


def collect_policy_versions(rule_results: list[RuleResult]) -> list[dict[str, str]]:
    versions = []
    seen = set()

    for rule_result in rule_results:
        if not rule_result.policy_version and not rule_result.policy_version_id:
            continue

        key = (rule_result.policy_name, rule_result.policy_version_id)
        if key in seen:
            continue

        seen.add(key)
        versions.append(
            {
                "policy_name": rule_result.policy_name or "",
                "policy_version": rule_result.policy_version or "",
                "policy_version_id": rule_result.policy_version_id or "",
            }
        )

    return versions


def get_field_value(input_data: Mapping[str, Any], field_path: str) -> Any:
    current: Any = input_data

    for part in field_path.split("."):
        if isinstance(current, Mapping) and part in current:
            current = current[part]
        else:
            return None

    return current


def append_if_present(values: list[str], value: Any) -> None:
    if value:
        values.append(str(value))


def unique_preserve_order(values: list[str]) -> list[str]:
    seen = set()
    result = []

    for value in values:
        if value in seen:
            continue

        seen.add(value)
        result.append(value)

    return result


def string_or_none(value: Any) -> str | None:
    if value is None:
        return None

    return str(value)


def to_json_compatible(value: Any) -> Any:
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, list):
        return [to_json_compatible(item) for item in value]
    if isinstance(value, dict):
        return {key: to_json_compatible(item) for key, item in value.items()}

    return value
