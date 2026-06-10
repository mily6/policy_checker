from collections.abc import Mapping
from typing import Any

from rest_framework import serializers

SUPPORTED_OPERATORS = {
    "equals",
    "not_equals",
    "greater_than",
    "greater_or_equal",
    "less_than",
    "less_or_equal",
    "contains",
    "not_contains",
    "is_empty",
    "is_not_empty",
    "in",
    "not_in",
}

OPERATORS_WITHOUT_VALUE = {"is_empty", "is_not_empty"}

SUPPORTED_EFFECTS = {
    "APPROVE",
    "REQUIRE_REVIEW",
    "REJECT",
    "REQUIRE_FIELD",
    "ADD_RISK_POINTS",
    "ADD_REASON_CODE",
}


def validate_condition_payload(condition: Any) -> dict[str, list[dict[str, Any]]]:
    if not isinstance(condition, Mapping):
        raise serializers.ValidationError("Condition must be an object.")

    conditions = condition.get("conditions")
    if not isinstance(conditions, list) or not conditions:
        raise serializers.ValidationError("Condition must contain a non-empty list.")

    for item in conditions:
        validate_condition_item(item)

    return {"conditions": [dict(item) for item in conditions]}


def validate_condition_item(item: Any) -> None:
    if not isinstance(item, Mapping):
        raise serializers.ValidationError("Each condition must be an object.")

    field = item.get("field")
    operator = item.get("operator")

    if not isinstance(field, str) or not field.strip():
        raise serializers.ValidationError("Each condition requires a field name.")
    if operator not in SUPPORTED_OPERATORS:
        raise serializers.ValidationError(f"Unsupported operator: {operator}")
    if operator not in OPERATORS_WITHOUT_VALUE and "value" not in item:
        raise serializers.ValidationError(
            f"Operator {operator} requires an explicit value."
        )


def validate_effect_payload(effect: Any) -> list[dict[str, Any]]:
    if not isinstance(effect, list) or not effect:
        raise serializers.ValidationError("Effect must be a non-empty list.")

    for item in effect:
        validate_effect_item(item)

    return [dict(item) for item in effect]


def validate_effect_item(item: Any) -> None:
    if not isinstance(item, Mapping):
        raise serializers.ValidationError("Each effect must be an object.")

    effect_type = item.get("type")
    if effect_type not in SUPPORTED_EFFECTS:
        raise serializers.ValidationError(f"Unsupported effect: {effect_type}")

    if effect_type == "REQUIRE_REVIEW" and not item.get("approver"):
        raise serializers.ValidationError("REQUIRE_REVIEW requires approver.")
    if effect_type == "REQUIRE_FIELD" and not item.get("field"):
        raise serializers.ValidationError("REQUIRE_FIELD requires field.")
    if effect_type == "ADD_REASON_CODE" and not item.get("code"):
        raise serializers.ValidationError("ADD_REASON_CODE requires code.")
    if effect_type == "ADD_RISK_POINTS":
        points = item.get("points")
        if not isinstance(points, int) or points < 0:
            raise serializers.ValidationError(
                "ADD_RISK_POINTS requires non-negative integer points."
            )
