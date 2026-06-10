import pytest
from rest_framework.test import APIClient

from apps.audit.models import AuditEvent
from apps.common.choices import PolicyStatus
from apps.policies.models import Policy, PolicyVersion
from apps.rules.models import Rule
from apps.users.models import Role, RoleCode, User


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def policy_owner() -> User:
    user = User.objects.create_user(
        username="policy-api-owner",
        email="policy-api-owner@example.com",
        password="password",
    )
    assign_role(user, RoleCode.POLICY_OWNER)
    return user


@pytest.fixture
def policy_approver() -> User:
    user = User.objects.create_user(
        username="policy-api-approver",
        email="policy-api-approver@example.com",
        password="password",
    )
    assign_role(user, RoleCode.POLICY_APPROVER)
    return user


@pytest.fixture
def auditor() -> User:
    user = User.objects.create_user(
        username="policy-api-auditor",
        email="policy-api-auditor@example.com",
        password="password",
    )
    assign_role(user, RoleCode.AUDITOR)
    return user


@pytest.mark.django_db
def test_create_policy_creates_initial_draft_version(api_client, policy_owner):
    api_client.force_authenticate(user=policy_owner)

    response = api_client.post(
        "/api/policies/",
        {
            "name": "Demo procurement policy",
            "description": "Demo policy",
            "domain": "PROCUREMENT",
        },
        format="json",
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["status"] == PolicyStatus.DRAFT
    assert payload["current_version"]["version_number"] == 1
    assert payload["current_version"]["status"] == PolicyStatus.DRAFT
    assert Policy.objects.count() == 1
    assert PolicyVersion.objects.count() == 1
    assert AuditEvent.objects.filter(action="POLICY_CREATED").exists()


@pytest.mark.django_db
def test_requester_cannot_manage_policies(api_client):
    user = User.objects.create_user(
        username="requester-policy-api",
        email="requester-policy-api@example.com",
        password="password",
    )
    assign_role(user, RoleCode.REQUESTER)
    api_client.force_authenticate(user=user)

    response = api_client.post(
        "/api/policies/",
        {"name": "Blocked policy", "domain": "PROCUREMENT"},
        format="json",
    )

    assert response.status_code == 403


@pytest.mark.django_db
def test_policy_update_is_audited(api_client, policy_owner):
    api_client.force_authenticate(user=policy_owner)
    policy = create_policy(api_client)

    response = api_client.patch(
        f"/api/policies/{policy['id']}/",
        {"name": "Updated procurement policy"},
        format="json",
    )

    assert response.status_code == 200
    audit_event = AuditEvent.objects.get(action="POLICY_UPDATED")
    assert audit_event.actor == policy_owner
    assert audit_event.metadata["changes"]["name"] == {
        "from": "API procurement policy",
        "to": "Updated procurement policy",
    }


@pytest.mark.django_db
def test_auditor_cannot_list_policy_workbench_resources(api_client, auditor):
    api_client.force_authenticate(user=auditor)

    policies_response = api_client.get("/api/policies/")
    versions_response = api_client.get("/api/policy-versions/")
    rules_response = api_client.get("/api/rules/")

    assert policies_response.status_code == 403
    assert versions_response.status_code == 403
    assert rules_response.status_code == 403


@pytest.mark.django_db
def test_rule_crud_validates_condition_and_effect(api_client, policy_owner):
    api_client.force_authenticate(user=policy_owner)
    policy = create_policy(api_client)
    version_id = policy["current_version"]["id"]

    invalid_response = api_client.post(
        "/api/rules/",
        {
            **valid_rule_payload(version_id),
            "condition": {
                "conditions": [
                    {
                        "field": "annual_cost",
                        "operator": "python_eval",
                        "value": 5000,
                    }
                ]
            },
        },
        format="json",
    )
    assert invalid_response.status_code == 400
    assert "Unsupported operator" in str(invalid_response.json())

    response = api_client.post(
        "/api/rules/",
        valid_rule_payload(version_id),
        format="json",
    )

    assert response.status_code == 201
    assert response.json()["name"] == "SaaS threshold review"
    assert Rule.objects.count() == 1
    assert AuditEvent.objects.filter(action="RULE_CREATED").exists()


@pytest.mark.django_db
def test_rule_update_and_delete_are_audited(api_client, policy_owner):
    api_client.force_authenticate(user=policy_owner)
    policy = create_policy(api_client)
    version_id = policy["current_version"]["id"]
    create_response = api_client.post(
        "/api/rules/",
        valid_rule_payload(version_id),
        format="json",
    )
    assert create_response.status_code == 201
    rule_id = Rule.objects.get(name="SaaS threshold review").id

    update_response = api_client.patch(
        f"/api/rules/{rule_id}/",
        {"name": "Updated SaaS threshold review"},
        format="json",
    )
    delete_response = api_client.delete(f"/api/rules/{rule_id}/")

    assert update_response.status_code == 200
    assert delete_response.status_code == 204
    updated_event = AuditEvent.objects.get(action="RULE_UPDATED")
    assert updated_event.metadata["changes"]["name"] == {
        "from": "SaaS threshold review",
        "to": "Updated SaaS threshold review",
    }
    deleted_event = AuditEvent.objects.get(action="RULE_DELETED")
    assert (
        deleted_event.metadata["rule_snapshot"]["name"]
        == "Updated SaaS threshold review"
    )


@pytest.mark.django_db
def test_rule_test_endpoint_evaluates_visible_rules(api_client, policy_owner):
    api_client.force_authenticate(user=policy_owner)
    policy = create_policy(api_client)
    version_id = policy["current_version"]["id"]
    api_client.post("/api/rules/", valid_rule_payload(version_id), format="json")

    response = api_client.post(
        "/api/rules/test/",
        {
            "policy_version_id": version_id,
            "input_data": {
                "category": "SAAS",
                "annual_cost": 8000,
            },
        },
        format="json",
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["decision"] == "REQUIRES_REVIEW"
    assert payload["rules_tested"] == 1
    assert payload["required_approvers"] == ["PROCUREMENT_MANAGER"]
    assert payload["matched_rules"][0]["rule_name"] == "SaaS threshold review"


@pytest.mark.django_db
def test_policy_approver_cannot_run_rule_tests(api_client, policy_approver):
    api_client.force_authenticate(user=policy_approver)

    response = api_client.post(
        "/api/rules/test/",
        {"input_data": {"category": "SAAS"}},
        format="json",
    )

    assert response.status_code == 403


@pytest.mark.django_db
def test_rule_export_and_import(api_client, policy_owner):
    api_client.force_authenticate(user=policy_owner)
    policy = create_policy(api_client)
    version_id = policy["current_version"]["id"]
    create_rule_response = api_client.post(
        "/api/rules/",
        valid_rule_payload(version_id),
        format="json",
    )
    assert create_rule_response.status_code == 201

    export_response = api_client.get(f"/api/rules/export/?policy_version={version_id}")

    assert export_response.status_code == 200
    export_payload = export_response.json()
    assert export_payload["count"] == 1
    assert export_payload["rules"][0]["name"] == "SaaS threshold review"

    import_payload = valid_rule_payload(version_id, name="Imported SaaS review")
    import_payload.pop("policy_version_id")
    import_response = api_client.post(
        "/api/rules/import/",
        {
            "policy_version_id": version_id,
            "replace_existing": False,
            "rules": [import_payload],
        },
        format="json",
    )

    assert import_response.status_code == 201
    assert import_response.json()["imported_count"] == 1
    assert Rule.objects.filter(name="Imported SaaS review").exists()
    assert AuditEvent.objects.filter(action="RULES_IMPORTED").exists()


@pytest.mark.django_db
def test_rule_import_requires_draft_version(api_client, policy_owner, policy_approver):
    api_client.force_authenticate(user=policy_owner)
    policy = create_policy(api_client)
    version_id = policy["current_version"]["id"]
    api_client.post(f"/api/policy-versions/{version_id}/submit_for_review/")
    api_client.force_authenticate(user=policy_approver)
    publish_response = api_client.post(f"/api/policy-versions/{version_id}/publish/")
    assert publish_response.status_code == 200

    api_client.force_authenticate(user=policy_owner)
    import_payload = valid_rule_payload(version_id, name="Blocked import")
    import_payload.pop("policy_version_id")

    response = api_client.post(
        "/api/rules/import/",
        {
            "policy_version_id": version_id,
            "replace_existing": False,
            "rules": [import_payload],
        },
        format="json",
    )

    assert response.status_code == 400
    assert "draft policy versions" in str(response.json())


@pytest.mark.django_db
def test_publish_policy_version_and_archive_previous_version(
    api_client,
    policy_owner,
    policy_approver,
):
    api_client.force_authenticate(user=policy_owner)
    policy = create_policy(api_client)
    policy_id = policy["id"]
    version_id = policy["current_version"]["id"]
    api_client.post("/api/rules/", valid_rule_payload(version_id), format="json")

    review_response = api_client.post(
        f"/api/policy-versions/{version_id}/submit_for_review/"
    )
    assert review_response.status_code == 200
    assert review_response.json()["status"] == PolicyStatus.IN_REVIEW

    owner_publish_response = api_client.post(
        f"/api/policy-versions/{version_id}/publish/"
    )
    assert owner_publish_response.status_code == 403

    api_client.force_authenticate(user=policy_approver)
    publish_response = api_client.post(f"/api/policy-versions/{version_id}/publish/")
    assert publish_response.status_code == 200
    assert publish_response.json()["status"] == PolicyStatus.PUBLISHED

    policy_from_db = Policy.objects.get(id=policy_id)
    assert policy_from_db.status == PolicyStatus.PUBLISHED
    assert str(policy_from_db.current_version_id) == version_id

    api_client.force_authenticate(user=policy_owner)
    create_v2_response = api_client.post(
        f"/api/policies/{policy_id}/create_version/",
        {"change_summary": "Raise thresholds", "clone_from_current": True},
        format="json",
    )
    assert create_v2_response.status_code == 201
    v2_id = create_v2_response.json()["id"]
    assert create_v2_response.json()["version_number"] == 2
    assert Rule.objects.filter(policy_version_id=v2_id).count() == 1

    cannot_change_published = api_client.post(
        "/api/rules/",
        valid_rule_payload(version_id, name="Cannot change published version"),
        format="json",
    )
    assert cannot_change_published.status_code == 400

    api_client.post(f"/api/policy-versions/{v2_id}/submit_for_review/")
    api_client.force_authenticate(user=policy_approver)
    publish_v2_response = api_client.post(f"/api/policy-versions/{v2_id}/publish/")

    assert publish_v2_response.status_code == 200
    assert PolicyVersion.objects.get(id=version_id).status == PolicyStatus.ARCHIVED
    published_v2 = PolicyVersion.objects.get(id=v2_id)
    assert Policy.objects.get(id=policy_id).current_version_id == published_v2.id
    assert AuditEvent.objects.filter(action="POLICY_VERSION_PUBLISHED").count() == 2


@pytest.mark.django_db
def test_policy_approver_can_reject_policy_version(
    api_client,
    policy_owner,
    policy_approver,
):
    api_client.force_authenticate(user=policy_owner)
    policy = create_policy(api_client)
    version_id = policy["current_version"]["id"]
    submit_response = api_client.post(
        f"/api/policy-versions/{version_id}/submit_for_review/"
    )
    assert submit_response.status_code == 200

    owner_reject_response = api_client.post(
        f"/api/policy-versions/{version_id}/reject/",
        {"reason": "Owner cannot approve own version."},
        format="json",
    )
    assert owner_reject_response.status_code == 403

    api_client.force_authenticate(user=policy_approver)
    reject_response = api_client.post(
        f"/api/policy-versions/{version_id}/reject/",
        {"reason": "Missing approval evidence."},
        format="json",
    )

    assert reject_response.status_code == 200
    assert reject_response.json()["status"] == PolicyStatus.ARCHIVED
    version = PolicyVersion.objects.get(id=version_id)
    assert version.status == PolicyStatus.ARCHIVED
    assert version.effective_to is not None
    assert AuditEvent.objects.filter(
        action="POLICY_VERSION_REJECTED",
        metadata__version_id=version_id,
        metadata__reason="Missing approval evidence.",
    ).exists()


@pytest.mark.django_db
def test_policy_approver_can_unarchive_policy_version_with_comment(
    api_client,
    policy_owner,
    policy_approver,
):
    api_client.force_authenticate(user=policy_owner)
    policy = create_policy(api_client)
    policy_id = policy["id"]
    version_id = policy["current_version"]["id"]
    api_client.post(f"/api/policy-versions/{version_id}/submit_for_review/")

    api_client.force_authenticate(user=policy_approver)
    reject_response = api_client.post(
        f"/api/policy-versions/{version_id}/reject/",
        {"reason": "Rejected for missing ownership evidence."},
        format="json",
    )
    assert reject_response.status_code == 200

    missing_comment_response = api_client.post(
        f"/api/policy-versions/{version_id}/unarchive/",
        {"comment": ""},
        format="json",
    )
    assert missing_comment_response.status_code == 400

    api_client.force_authenticate(user=policy_owner)
    owner_response = api_client.post(
        f"/api/policy-versions/{version_id}/unarchive/",
        {"comment": "Owner cannot restore archived policy versions."},
        format="json",
    )
    assert owner_response.status_code == 403

    api_client.force_authenticate(user=policy_approver)
    unarchive_response = api_client.post(
        f"/api/policy-versions/{version_id}/unarchive/",
        {"comment": "Evidence was provided after rejection."},
        format="json",
    )

    assert unarchive_response.status_code == 200
    assert unarchive_response.json()["status"] == PolicyStatus.IN_REVIEW
    version = PolicyVersion.objects.get(id=version_id)
    assert version.status == PolicyStatus.IN_REVIEW
    assert version.effective_from is None
    assert version.effective_to is None
    policy_from_db = Policy.objects.get(id=policy_id)
    assert policy_from_db.status == PolicyStatus.IN_REVIEW
    assert policy_from_db.current_version_id == version.id
    assert AuditEvent.objects.filter(
        action="POLICY_VERSION_UNARCHIVED",
        metadata__version_id=version_id,
        metadata__comment="Evidence was provided after rejection.",
    ).exists()


def create_policy(api_client: APIClient) -> dict:
    response = api_client.post(
        "/api/policies/",
        {
            "name": "API procurement policy",
            "description": "API policy",
            "domain": "PROCUREMENT",
        },
        format="json",
    )
    assert response.status_code == 201
    return response.json()


def valid_rule_payload(version_id: str, name: str = "SaaS threshold review") -> dict:
    return {
        "policy_version_id": version_id,
        "name": name,
        "description": "Review SaaS above threshold.",
        "severity": "WARNING",
        "condition_joiner": "ALL",
        "condition": {
            "conditions": [
                {"field": "category", "operator": "equals", "value": "SAAS"},
                {"field": "annual_cost", "operator": "greater_than", "value": 5000},
            ]
        },
        "effect": [
            {
                "type": "REQUIRE_REVIEW",
                "approver": "PROCUREMENT_MANAGER",
                "next_step": "Obtain Procurement approval.",
            }
        ],
        "reason": "SaaS above threshold requires Procurement review.",
        "enabled": True,
        "priority": 10,
    }


def assign_role(user: User, role_code: RoleCode) -> None:
    role, _created = Role.objects.get_or_create(
        code=role_code,
        defaults={"name": role_code.label},
    )
    user.roles.add(role)
