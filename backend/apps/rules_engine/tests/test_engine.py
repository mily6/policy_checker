import pytest

from apps.rules_engine import (
    APPROVED,
    MISSING_INFORMATION,
    REJECTED,
    REQUIRES_REVIEW,
    evaluate_policy,
)
from apps.rules_engine.exceptions import UnsupportedEffectError


def test_demo_saas_personal_data_scenario_returns_missing_information():
    input_data = {
        "category": "SAAS",
        "annual_cost": 8000,
        "vendor_country": "US",
        "processes_personal_data": True,
        "has_dpa": False,
        "vendor_risk": "UNKNOWN",
        "urgency": "NORMAL",
    }

    result = evaluate_policy(
        input_data,
        [
            {
                "name": "SaaS above threshold",
                "policy_name": "Purchase approval policy",
                "policy_version": "v1",
                "policy_version_id": "purchase-v1",
                "condition_joiner": "ALL",
                "condition": {
                    "conditions": [
                        {
                            "field": "category",
                            "operator": "equals",
                            "value": "SAAS",
                        },
                        {
                            "field": "annual_cost",
                            "operator": "greater_than",
                            "value": 5000,
                        },
                    ]
                },
                "effect": [
                    {
                        "type": "REQUIRE_REVIEW",
                        "approver": "PROCUREMENT_MANAGER",
                        "next_step": "Obtain Procurement approval.",
                    }
                ],
                "reason": "SaaS purchases above 5,000 EUR require review.",
                "priority": 10,
            },
            {
                "name": "DPA required",
                "policy_name": "Personal data processing policy",
                "policy_version": "v1",
                "policy_version_id": "data-v1",
                "condition_joiner": "ALL",
                "condition": {
                    "conditions": [
                        {
                            "field": "processes_personal_data",
                            "operator": "equals",
                            "value": True,
                        },
                        {
                            "field": "has_dpa",
                            "operator": "equals",
                            "value": False,
                        },
                    ]
                },
                "effect": [
                    {
                        "type": "REQUIRE_FIELD",
                        "field": "dpa_document",
                        "next_step": "Upload a DPA document.",
                    }
                ],
                "reason": "DPA is required for personal data processing.",
                "priority": 20,
            },
            {
                "name": "Non-EEA transfer",
                "policy_name": "Personal data processing policy",
                "policy_version": "v1",
                "policy_version_id": "data-v1",
                "condition_joiner": "ALL",
                "condition": {
                    "conditions": [
                        {
                            "field": "processes_personal_data",
                            "operator": "equals",
                            "value": True,
                        },
                        {
                            "field": "vendor_country",
                            "operator": "not_in",
                            "value": ["PL", "DE", "FR"],
                        },
                    ]
                },
                "effect": [
                    {
                        "type": "REQUIRE_REVIEW",
                        "approver": "DPO",
                        "next_step": "Obtain DPO approval.",
                    }
                ],
                "reason": "Non-EEA transfers require DPO review.",
                "priority": 30,
            },
        ],
    )

    assert result.decision == MISSING_INFORMATION
    assert result.missing_fields == ["dpa_document"]
    assert result.required_approvers == ["PROCUREMENT_MANAGER", "DPO"]
    assert len(result.matched_rules) == 3
    assert len(result.applied_policy_versions) == 2


def test_rejected_has_highest_decision_priority():
    result = evaluate_policy(
        {"vendor_risk": "HIGH", "sanctioned_vendor": True},
        [
            {
                "name": "High risk review",
                "condition_joiner": "ALL",
                "condition": {
                    "conditions": [
                        {
                            "field": "vendor_risk",
                            "operator": "equals",
                            "value": "HIGH",
                        }
                    ]
                },
                "effect": [{"type": "REQUIRE_REVIEW", "approver": "SECURITY"}],
                "reason": "High-risk vendor requires Security review.",
            },
            {
                "name": "Sanctioned vendor",
                "condition_joiner": "ALL",
                "condition": {
                    "conditions": [
                        {
                            "field": "sanctioned_vendor",
                            "operator": "equals",
                            "value": True,
                        }
                    ]
                },
                "effect": [{"type": "REJECT"}],
                "reason": "Sanctioned vendors are blocked.",
            },
        ],
    )

    assert result.decision == REJECTED


def test_required_field_effect_is_skipped_when_field_exists():
    result = evaluate_policy(
        {"processes_personal_data": True, "has_dpa": False, "dpa_document": True},
        [
            {
                "name": "DPA required",
                "condition_joiner": "ALL",
                "condition": {
                    "conditions": [
                        {
                            "field": "processes_personal_data",
                            "operator": "equals",
                            "value": True,
                        },
                        {
                            "field": "has_dpa",
                            "operator": "equals",
                            "value": False,
                        },
                    ]
                },
                "effect": [
                    {
                        "type": "REQUIRE_FIELD",
                        "field": "dpa_document",
                        "next_step": "Upload a DPA document.",
                    }
                ],
                "reason": "DPA is required for personal data processing.",
            }
        ],
    )

    assert result.decision == APPROVED
    assert result.missing_fields == []
    assert result.matched_rules[0].effects == []


def test_any_joiner_matches_when_one_condition_is_true():
    result = evaluate_policy(
        {"annual_cost": 1000, "urgency": "EMERGENCY"},
        [
            {
                "name": "Finance or emergency review",
                "condition_joiner": "ANY",
                "condition": {
                    "conditions": [
                        {
                            "field": "annual_cost",
                            "operator": "greater_or_equal",
                            "value": 50000,
                        },
                        {
                            "field": "urgency",
                            "operator": "equals",
                            "value": "EMERGENCY",
                        },
                    ]
                },
                "effect": [{"type": "REQUIRE_REVIEW", "approver": "PROCUREMENT"}],
                "reason": "Finance or emergency review is required.",
            }
        ],
    )

    assert result.decision == REQUIRES_REVIEW
    assert result.required_approvers == ["PROCUREMENT"]


def test_no_matched_rules_returns_approved():
    result = evaluate_policy(
        {"category": "HARDWARE", "annual_cost": 1000},
        [
            {
                "name": "SaaS review",
                "condition_joiner": "ALL",
                "condition": {
                    "conditions": [
                        {
                            "field": "category",
                            "operator": "equals",
                            "value": "SAAS",
                        }
                    ]
                },
                "effect": [{"type": "REQUIRE_REVIEW", "approver": "PROCUREMENT"}],
                "reason": "SaaS review required.",
            }
        ],
    )

    assert result.decision == APPROVED
    assert result.matched_rules == []
    assert len(result.unmatched_rules) == 1


def test_disabled_rules_are_skipped():
    result = evaluate_policy(
        {"category": "SAAS"},
        [
            {
                "name": "Disabled SaaS reject",
                "enabled": False,
                "condition_joiner": "ALL",
                "condition": {
                    "conditions": [
                        {
                            "field": "category",
                            "operator": "equals",
                            "value": "SAAS",
                        }
                    ]
                },
                "effect": [{"type": "REJECT"}],
                "reason": "Disabled rule should not run.",
            }
        ],
    )

    assert result.decision == APPROVED
    assert result.matched_rules == []
    assert result.unmatched_rules == []


def test_unsupported_effect_is_rejected():
    with pytest.raises(UnsupportedEffectError):
        evaluate_policy(
            {"category": "SAAS"},
            [
                {
                    "name": "Unsafe effect",
                    "condition_joiner": "ALL",
                    "condition": {
                        "conditions": [
                            {
                                "field": "category",
                                "operator": "equals",
                                "value": "SAAS",
                            }
                        ]
                    },
                    "effect": [{"type": "EXECUTE_CODE"}],
                    "reason": "This should be rejected.",
                }
            ],
        )
