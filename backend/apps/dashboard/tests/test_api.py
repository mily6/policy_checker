import pytest
from rest_framework.test import APIClient

from apps.common.choices import Decision, PolicyStatus, RequestStatus, Urgency
from apps.evaluations.models import PolicyEvaluation, PolicyEvaluationRuleMatch
from apps.policies.models import Policy, PolicyVersion
from apps.purchase_requests.models import PurchaseRequest
from apps.rules.models import Rule
from apps.users.models import Role, RoleCode, User


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def requester() -> User:
    user = User.objects.create_user(
        username="dashboard-requester",
        email="dashboard-requester@example.com",
        password="password",
    )
    assign_role(user, RoleCode.REQUESTER)
    return user


@pytest.fixture
def reviewer() -> User:
    user = User.objects.create_user(
        username="dashboard-reviewer",
        email="dashboard-reviewer@example.com",
        password="password",
    )
    assign_role(user, RoleCode.REVIEWER)
    return user


@pytest.fixture
def policy_owner() -> User:
    user = User.objects.create_user(
        username="dashboard-policy-owner",
        email="dashboard-policy-owner@example.com",
        password="password",
    )
    assign_role(user, RoleCode.POLICY_OWNER)
    return user


@pytest.fixture
def policy_approver() -> User:
    user = User.objects.create_user(
        username="dashboard-policy-approver",
        email="dashboard-policy-approver@example.com",
        password="password",
    )
    assign_role(user, RoleCode.POLICY_APPROVER)
    return user


@pytest.mark.django_db
def test_dashboard_summary_requires_authentication(api_client):
    response = api_client.get("/api/dashboard/summary/")

    assert response.status_code in {401, 403}


@pytest.mark.django_db
def test_requester_cannot_view_operational_dashboard(api_client, requester):
    api_client.force_authenticate(user=requester)

    response = api_client.get("/api/dashboard/summary/")

    assert response.status_code == 403


@pytest.mark.django_db
def test_reviewer_dashboard_counts_all_requests(api_client, requester, reviewer):
    other_requester = User.objects.create_user(
        username="dashboard-other-requester",
        email="dashboard-other-requester@example.com",
        password="password",
    )
    assign_role(other_requester, RoleCode.REQUESTER)
    create_dashboard_requests(requester, other_requester)
    api_client.force_authenticate(user=reviewer)

    response = api_client.get("/api/dashboard/summary/")

    assert response.status_code == 200
    payload = response.json()
    assert payload["total_requests"] == 5
    assert payload["needs_review"] == 2
    assert payload["high_urgency_review"] == 2
    assert payload["top_fired_rules"][0] == {
        "rule_name": "SaaS threshold review",
        "fired_count": 3,
    }


@pytest.mark.django_db
def test_policy_owner_dashboard_counts_owned_and_global_policies(
    api_client,
    requester,
    policy_owner,
):
    other_requester = User.objects.create_user(
        username="dashboard-policy-owner-other-requester",
        email="dashboard-policy-owner-other-requester@example.com",
        password="password",
    )
    assign_role(other_requester, RoleCode.REQUESTER)
    other_policy_owner = User.objects.create_user(
        username="dashboard-other-policy-owner",
        email="dashboard-other-policy-owner@example.com",
        password="password",
    )
    assign_role(other_policy_owner, RoleCode.POLICY_OWNER)
    create_dashboard_requests(requester, other_requester)
    create_dashboard_policies(policy_owner)
    create_dashboard_policies(other_policy_owner)
    api_client.force_authenticate(user=policy_owner)

    response = api_client.get("/api/dashboard/summary/")

    assert response.status_code == 200
    payload = response.json()
    assert payload["total_requests"] == 5
    assert payload["needs_review"] == 2
    assert payload["rejected"] == 0
    assert payload["average_decision_time_hours"] is None
    assert payload["top_missing_fields"] == ["DPA document"]
    assert [card["label"] for card in payload["cards"]] == [
        "Created requests",
        "Auto approved",
        "Needs review",
        "Missing info",
        "Rejected",
        "Avg decision time",
    ]
    assert payload["top_fired_rules"][0] == {
        "rule_name": "SaaS threshold review",
        "fired_count": 3,
    }
    assert payload["total_policies"] == 3
    assert payload["draft_policy_versions"] == 1
    assert payload["policy_versions_in_review"] == 1
    assert payload["published_policy_versions"] == 1
    assert payload["archived_policy_versions"] == 1
    assert payload["total_rules"] == 3
    assert payload["enabled_rules"] == 2
    assert payload["global_total_policies"] == 6
    assert payload["global_draft_policy_versions"] == 2
    assert payload["global_policy_versions_in_review"] == 2
    assert payload["global_published_policy_versions"] == 2
    assert payload["global_archived_policy_versions"] == 2
    assert payload["global_total_rules"] == 6
    assert payload["global_enabled_rules"] == 4
    assert [card["label"] for card in payload["policy_cards"]] == [
        "Policies",
        "Draft versions",
        "In review",
        "Published versions",
        "Rule definitions",
        "Archived versions",
    ]
    assert payload["global_policy_cards"][0] == {
        "label": "Policies",
        "value": "6",
        "trend": "+6 last 7 days",
        "tone": "blue",
    }


@pytest.mark.django_db
def test_policy_approver_dashboard_exposes_policy_stats(
    api_client,
    requester,
    policy_owner,
    policy_approver,
):
    other_requester = User.objects.create_user(
        username="dashboard-approver-other-requester",
        email="dashboard-approver-other-requester@example.com",
        password="password",
    )
    assign_role(other_requester, RoleCode.REQUESTER)
    create_dashboard_requests(requester, other_requester)
    create_dashboard_policies(policy_owner)
    api_client.force_authenticate(user=policy_approver)

    response = api_client.get("/api/dashboard/summary/")

    assert response.status_code == 200
    payload = response.json()
    assert payload["total_requests"] == 0
    assert payload["needs_review"] == 0
    assert payload["total_policies"] == 3
    assert payload["global_total_policies"] == 3
    assert payload["policy_versions_in_review"] == 1
    assert payload["policy_cards"][2] == {
        "label": "In review",
        "value": "1",
        "trend": "waiting for approval",
        "tone": "amber",
    }


def create_dashboard_requests(requester: User, other_requester: User) -> None:
    PurchaseRequest.objects.create(
        title="Draft request",
        requester=requester,
        status=RequestStatus.DRAFT,
    )
    auto_request = PurchaseRequest.objects.create(
        title="Auto approved request",
        requester=requester,
        status=RequestStatus.AUTO_APPROVED,
        decision=Decision.APPROVED,
    )
    review_request = PurchaseRequest.objects.create(
        title="Review request",
        requester=requester,
        status=RequestStatus.IN_REVIEW,
        decision=Decision.REQUIRES_REVIEW,
        urgency=Urgency.HIGH,
    )
    missing_request = PurchaseRequest.objects.create(
        title="Missing information request",
        requester=requester,
        status=RequestStatus.NEEDS_INFORMATION,
        decision=Decision.MISSING_INFORMATION,
    )
    missing_evaluation = PolicyEvaluation.objects.create(
        request=missing_request,
        decision=Decision.MISSING_INFORMATION,
        input_snapshot={},
        result_snapshot={"missing_fields": ["dpa_document"]},
        applied_policy_versions=[],
    )
    other_review_request = PurchaseRequest.objects.create(
        title="Other requester review request",
        requester=other_requester,
        status=RequestStatus.IN_REVIEW,
        decision=Decision.REQUIRES_REVIEW,
        urgency=Urgency.EMERGENCY,
    )
    auto_evaluation = PolicyEvaluation.objects.create(
        request=auto_request,
        decision=Decision.APPROVED,
        input_snapshot={},
        result_snapshot={},
        applied_policy_versions=[],
    )
    review_evaluation = PolicyEvaluation.objects.create(
        request=review_request,
        decision=Decision.REQUIRES_REVIEW,
        input_snapshot={},
        result_snapshot={},
        applied_policy_versions=[],
    )
    other_review_evaluation = PolicyEvaluation.objects.create(
        request=other_review_request,
        decision=Decision.REQUIRES_REVIEW,
        input_snapshot={},
        result_snapshot={},
        applied_policy_versions=[],
    )
    create_rule_match(auto_evaluation, "SaaS threshold review")
    create_rule_match(review_evaluation, "SaaS threshold review")
    create_rule_match(missing_evaluation, "DPA evidence required")
    create_rule_match(other_review_evaluation, "SaaS threshold review")


def create_dashboard_policies(owner: User) -> None:
    published_policy = Policy.objects.create(
        name="Published policy",
        domain="PROCUREMENT",
        status=PolicyStatus.PUBLISHED,
        owner=owner,
    )
    published_version = PolicyVersion.objects.create(
        policy=published_policy,
        version_number=1,
        status=PolicyStatus.PUBLISHED,
        author=owner,
    )
    published_policy.current_version = published_version
    published_policy.save(update_fields=["current_version", "updated_at"])

    draft_policy = Policy.objects.create(
        name="Draft policy",
        domain="FINANCE",
        status=PolicyStatus.DRAFT,
        owner=owner,
    )
    draft_version = PolicyVersion.objects.create(
        policy=draft_policy,
        version_number=1,
        status=PolicyStatus.DRAFT,
        author=owner,
    )
    draft_policy.current_version = draft_version
    draft_policy.save(update_fields=["current_version", "updated_at"])

    review_policy = Policy.objects.create(
        name="Review policy",
        domain="DATA_SECURITY",
        status=PolicyStatus.IN_REVIEW,
        owner=owner,
    )
    review_version = PolicyVersion.objects.create(
        policy=review_policy,
        version_number=1,
        status=PolicyStatus.IN_REVIEW,
        author=owner,
    )
    archived_version = PolicyVersion.objects.create(
        policy=review_policy,
        version_number=2,
        status=PolicyStatus.ARCHIVED,
        author=owner,
    )
    review_policy.current_version = review_version
    review_policy.save(update_fields=["current_version", "updated_at"])

    create_dashboard_rule(published_version, "Published rule", enabled=True)
    create_dashboard_rule(draft_version, "Draft rule", enabled=True)
    create_dashboard_rule(archived_version, "Archived rule", enabled=False)


def create_dashboard_rule(
    version: PolicyVersion,
    name: str,
    *,
    enabled: bool,
) -> None:
    Rule.objects.create(
        policy_version=version,
        name=name,
        description="Dashboard test rule.",
        condition={
            "conditions": [
                {"field": "category", "operator": "equals", "value": "SAAS"}
            ]
        },
        effect=[{"type": "REQUIRE_REVIEW", "approver": "PROCUREMENT_MANAGER"}],
        reason="Dashboard test rule reason.",
        enabled=enabled,
        priority=10,
    )


def assign_role(user: User, role_code: RoleCode) -> None:
    role, _created = Role.objects.get_or_create(
        code=role_code,
        defaults={"name": role_code.label},
    )
    user.roles.add(role)


def create_rule_match(evaluation: PolicyEvaluation, rule_name: str) -> None:
    PolicyEvaluationRuleMatch.objects.create(
        evaluation=evaluation,
        rule_name=rule_name,
        matched=True,
    )
