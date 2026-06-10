from collections.abc import Callable
from decimal import Decimal, InvalidOperation
from typing import Any

from apps.rules_engine.exceptions import UnsupportedOperatorError

EMPTY_VALUES = (None, "", [], {}, ())


def evaluate_operator(actual: Any, operator: str, expected: Any = None) -> bool:
    operators: dict[str, Callable[[Any, Any], bool]] = {
        "equals": equals,
        "not_equals": not_equals,
        "greater_than": greater_than,
        "greater_or_equal": greater_or_equal,
        "less_than": less_than,
        "less_or_equal": less_or_equal,
        "contains": contains,
        "not_contains": not_contains,
        "is_empty": is_empty,
        "is_not_empty": is_not_empty,
        "in": in_collection,
        "not_in": not_in_collection,
    }

    try:
        operation = operators[operator]
    except KeyError as exc:
        raise UnsupportedOperatorError(f"Unsupported operator: {operator}") from exc

    return operation(actual, expected)


def equals(actual: Any, expected: Any) -> bool:
    return actual == expected


def not_equals(actual: Any, expected: Any) -> bool:
    return actual != expected


def greater_than(actual: Any, expected: Any) -> bool:
    return compare_numbers(actual, expected, lambda left, right: left > right)


def greater_or_equal(actual: Any, expected: Any) -> bool:
    return compare_numbers(actual, expected, lambda left, right: left >= right)


def less_than(actual: Any, expected: Any) -> bool:
    return compare_numbers(actual, expected, lambda left, right: left < right)


def less_or_equal(actual: Any, expected: Any) -> bool:
    return compare_numbers(actual, expected, lambda left, right: left <= right)


def contains(actual: Any, expected: Any) -> bool:
    if actual is None:
        return False

    try:
        return expected in actual
    except TypeError:
        return False


def not_contains(actual: Any, expected: Any) -> bool:
    return not contains(actual, expected)


def is_empty(actual: Any, expected: Any = None) -> bool:
    return actual in EMPTY_VALUES


def is_not_empty(actual: Any, expected: Any = None) -> bool:
    return not is_empty(actual)


def in_collection(actual: Any, expected: Any) -> bool:
    if expected is None:
        return False

    try:
        return actual in expected
    except TypeError:
        return False


def not_in_collection(actual: Any, expected: Any) -> bool:
    return not in_collection(actual, expected)


def compare_numbers(
    actual: Any,
    expected: Any,
    comparator: Callable[[Decimal, Decimal], bool],
) -> bool:
    left = to_decimal(actual)
    right = to_decimal(expected)
    if left is None or right is None:
        return False

    return comparator(left, right)


def to_decimal(value: Any) -> Decimal | None:
    if isinstance(value, bool) or value is None:
        return None

    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError):
        return None
