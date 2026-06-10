import pytest

from apps.rules_engine.exceptions import UnsupportedOperatorError
from apps.rules_engine.operators import evaluate_operator


@pytest.mark.parametrize(
    ("actual", "operator", "expected"),
    [
        ("SAAS", "equals", "SAAS"),
        ("SAAS", "not_equals", "HARDWARE"),
        (8000, "greater_than", 5000),
        (5000, "greater_or_equal", 5000),
        (1000, "less_than", 5000),
        (5000, "less_or_equal", 5000),
        (["DPA", "CONTRACT"], "contains", "DPA"),
        (["CONTRACT"], "not_contains", "DPA"),
        ([], "is_empty", None),
        ("justification", "is_not_empty", None),
        ("US", "in", ["US", "GB"]),
        ("US", "not_in", ["PL", "DE"]),
    ],
)
def test_supported_operators_match(actual, operator, expected):
    assert evaluate_operator(actual, operator, expected) is True


def test_unsupported_operator_is_rejected():
    with pytest.raises(UnsupportedOperatorError):
        evaluate_operator("SAAS", "python_eval", "SAAS")
