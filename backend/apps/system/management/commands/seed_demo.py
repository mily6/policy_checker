from datetime import datetime
from typing import Any

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.common.choices import (
    ConditionJoiner,
    PolicyDomain,
    PolicyStatus,
    RuleSeverity,
)
from apps.policies.models import Policy, PolicyVersion
from apps.rules.models import Rule
from apps.users.models import Role, RoleCode

DEMO_PASSWORD = "PolicyChecker123!"
EFFECTIVE_FROM = timezone.make_aware(datetime(2026, 1, 1, 0, 0, 0))

ROLE_DEFINITIONS = [
    (
        RoleCode.REQUESTER,
        "Requester",
        "Can create and track own purchase or vendor requests.",
    ),
    (
        RoleCode.REVIEWER,
        "Reviewer",
        "Can review requests requiring human decisions.",
    ),
    (
        RoleCode.POLICY_OWNER,
        "Policy owner",
        "Can maintain policy drafts, versions and rules.",
    ),
    (
        RoleCode.POLICY_APPROVER,
        "Policy approver",
        "Can approve and publish policy versions.",
    ),
    (
        RoleCode.ADMIN,
        "Admin",
        "Can administer the system and inspect operational data.",
    ),
    (
        RoleCode.AUDITOR,
        "Auditor",
        "Can inspect immutable evaluation and decision history.",
    ),
]

USER_DEFINITIONS = [
    {
        "username": "requester",
        "email": "requester@example.com",
        "first_name": "Ada",
        "last_name": "Requester",
        "roles": [RoleCode.REQUESTER],
    },
    {
        "username": "reviewer",
        "email": "reviewer@example.com",
        "first_name": "Ben",
        "last_name": "Reviewer",
        "roles": [RoleCode.REVIEWER],
    },
    {
        "username": "policy-owner",
        "email": "policy-owner@example.com",
        "first_name": "Clara",
        "last_name": "Owner",
        "roles": [RoleCode.POLICY_OWNER],
    },
    {
        "username": "policy-approver",
        "email": "policy-approver@example.com",
        "first_name": "Dorian",
        "last_name": "Approver",
        "roles": [RoleCode.POLICY_APPROVER],
    },
    {
        "username": "auditor",
        "email": "auditor@example.com",
        "first_name": "Eve",
        "last_name": "Auditor",
        "roles": [RoleCode.AUDITOR],
    },
    {
        "username": "admin",
        "email": "admin@example.com",
        "first_name": "Frank",
        "last_name": "Admin",
        "roles": [RoleCode.ADMIN],
        "is_staff": True,
        "is_superuser": True,
    },
    {
        "username": "dpo",
        "email": "dpo@example.com",
        "first_name": "Grace",
        "last_name": "DPO",
        "roles": [RoleCode.REVIEWER],
    },
    {
        "username": "cfo",
        "email": "cfo@example.com",
        "first_name": "Henry",
        "last_name": "CFO",
        "roles": [RoleCode.REVIEWER],
    },
]

POLICY_DEFINITIONS = [
    {
        "name": "Purchase approval policy",
        "description": "Thresholds and review requirements for purchase requests.",
        "domain": PolicyDomain.PROCUREMENT,
        "rules": [
            {
                "name": "SaaS above 5,000 EUR requires Procurement review",
                "description": "Routes larger SaaS purchases to Procurement.",
                "severity": RuleSeverity.WARNING,
                "condition_joiner": ConditionJoiner.ALL,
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
                "reason": "SaaS purchases above 5,000 EUR require Procurement review.",
                "priority": 10,
            },
            {
                "name": "Emergency purchase requires post-approval justification",
                "description": (
                    "Requires additional justification for emergency purchases."
                ),
                "severity": RuleSeverity.WARNING,
                "condition_joiner": ConditionJoiner.ALL,
                "condition": {
                    "conditions": [
                        {
                            "field": "urgency",
                            "operator": "equals",
                            "value": "EMERGENCY",
                        }
                    ]
                },
                "effect": [
                    {
                        "type": "REQUIRE_FIELD",
                        "field": "emergency_justification",
                        "next_step": "Provide emergency purchase justification.",
                    },
                    {
                        "type": "ADD_REASON_CODE",
                        "code": "EMERGENCY_PURCHASE",
                    },
                ],
                "reason": "Emergency purchases require additional justification.",
                "priority": 20,
            },
        ],
    },
    {
        "name": "Personal data processing policy",
        "description": "Data protection checks for vendors processing personal data.",
        "domain": PolicyDomain.DATA_SECURITY,
        "rules": [
            {
                "name": "DPA is required when vendor processes personal data",
                "description": "Requires a DPA document for personal data processing.",
                "severity": RuleSeverity.BLOCKER,
                "condition_joiner": ConditionJoiner.ALL,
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
                        "attachment_type": "DPA",
                        "next_step": "Upload a DPA document.",
                    }
                ],
                "reason": "DPA is required when the vendor processes personal data.",
                "priority": 10,
            },
            {
                "name": "Non-EEA personal data transfer requires DPO review",
                "description": "Routes non-EEA personal data transfers to DPO review.",
                "severity": RuleSeverity.WARNING,
                "condition_joiner": ConditionJoiner.ALL,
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
                            "value": [
                                "AT",
                                "BE",
                                "BG",
                                "CY",
                                "CZ",
                                "DE",
                                "DK",
                                "EE",
                                "ES",
                                "FI",
                                "FR",
                                "GR",
                                "HR",
                                "HU",
                                "IE",
                                "IS",
                                "IT",
                                "LI",
                                "LT",
                                "LU",
                                "LV",
                                "MT",
                                "NL",
                                "NO",
                                "PL",
                                "PT",
                                "RO",
                                "SE",
                                "SI",
                                "SK",
                            ],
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
                "reason": "Non-EEA personal data transfers require DPO review.",
                "priority": 20,
            },
        ],
    },
    {
        "name": "Vendor risk policy",
        "description": "Security checks for risky vendors.",
        "domain": PolicyDomain.VENDOR_RISK,
        "rules": [
            {
                "name": "High-risk vendor requires Security review",
                "description": "Routes high-risk vendors to Security review.",
                "severity": RuleSeverity.WARNING,
                "condition_joiner": ConditionJoiner.ALL,
                "condition": {
                    "conditions": [
                        {
                            "field": "vendor_risk",
                            "operator": "equals",
                            "value": "HIGH",
                        }
                    ]
                },
                "effect": [
                    {
                        "type": "REQUIRE_REVIEW",
                        "approver": "SECURITY",
                        "next_step": "Obtain Security review.",
                    }
                ],
                "reason": "High-risk vendors require Security review.",
                "priority": 10,
            }
        ],
    },
    {
        "name": "Finance approval policy",
        "description": "Financial approval thresholds for large purchases.",
        "domain": PolicyDomain.FINANCE,
        "rules": [
            {
                "name": "Purchases above 50,000 EUR require CFO approval",
                "description": "Routes large purchases to Finance and CFO approval.",
                "severity": RuleSeverity.WARNING,
                "condition_joiner": ConditionJoiner.ALL,
                "condition": {
                    "conditions": [
                        {
                            "field": "annual_cost",
                            "operator": "greater_or_equal",
                            "value": 50000,
                        }
                    ]
                },
                "effect": [
                    {
                        "type": "REQUIRE_REVIEW",
                        "approver": "FINANCE",
                        "next_step": "Obtain Finance approval.",
                    },
                    {
                        "type": "REQUIRE_REVIEW",
                        "approver": "CFO",
                        "next_step": "Obtain CFO approval.",
                    },
                ],
                "reason": "Purchases above 50,000 EUR require financial approval.",
                "priority": 10,
            }
        ],
    },
]


class Command(BaseCommand):
    help = "Seed demo roles, users, published policies and rules."

    def add_arguments(self, parser):
        parser.add_argument(
            "--password",
            default=DEMO_PASSWORD,
            help="Password assigned to all demo users.",
        )

    @transaction.atomic
    def handle(self, *args: Any, **options: Any):
        password = options["password"]
        roles = self.seed_roles()
        users = self.seed_users(roles, password)
        policies, versions, rules = self.seed_policies(users["policy-owner"])

        self.stdout.write(
            self.style.SUCCESS(
                "Seeded demo data: "
                f"{len(roles)} roles, {len(users)} users, "
                f"{len(policies)} policies, {len(versions)} versions, "
                f"{len(rules)} rules."
            )
        )

    def seed_roles(self) -> dict[RoleCode, Role]:
        roles = {}
        for code, name, description in ROLE_DEFINITIONS:
            role, _created = Role.objects.update_or_create(
                code=code,
                defaults={"name": name, "description": description},
            )
            roles[code] = role

        return roles

    def seed_users(self, roles: dict[RoleCode, Role], password: str) -> dict[str, Any]:
        user_model = get_user_model()
        users = {}

        for definition in USER_DEFINITIONS:
            role_codes = definition["roles"]
            defaults = {
                "email": definition["email"],
                "first_name": definition["first_name"],
                "last_name": definition["last_name"],
                "is_active": True,
                "is_staff": definition.get("is_staff", False),
                "is_superuser": definition.get("is_superuser", False),
            }
            user, _created = user_model.objects.update_or_create(
                username=definition["username"],
                defaults=defaults,
            )
            user.set_password(password)
            user.save(update_fields=["password"])
            user.roles.set([roles[role_code] for role_code in role_codes])
            users[user.username] = user

        return users

    def seed_policies(
        self,
        owner,
    ) -> tuple[list[Policy], list[PolicyVersion], list[Rule]]:
        policies = []
        versions = []
        rules = []

        for definition in POLICY_DEFINITIONS:
            policy, _created = Policy.objects.update_or_create(
                name=definition["name"],
                domain=definition["domain"],
                defaults={
                    "description": definition["description"],
                    "status": PolicyStatus.PUBLISHED,
                    "owner": owner,
                },
            )
            version, _created = PolicyVersion.objects.update_or_create(
                policy=policy,
                version_number=1,
                defaults={
                    "status": PolicyStatus.PUBLISHED,
                    "effective_from": EFFECTIVE_FROM,
                    "effective_to": None,
                    "author": owner,
                    "change_summary": "Initial published demo version.",
                },
            )
            policy.current_version = version
            policy.save(update_fields=["current_version"])

            policies.append(policy)
            versions.append(version)

            for rule_definition in definition["rules"]:
                rule, _created = Rule.objects.update_or_create(
                    policy_version=version,
                    name=rule_definition["name"],
                    defaults={
                        "description": rule_definition["description"],
                        "severity": rule_definition["severity"],
                        "condition_joiner": rule_definition["condition_joiner"],
                        "condition": rule_definition["condition"],
                        "effect": rule_definition["effect"],
                        "reason": rule_definition["reason"],
                        "enabled": True,
                        "priority": rule_definition["priority"],
                    },
                )
                rules.append(rule)

        return policies, versions, rules
