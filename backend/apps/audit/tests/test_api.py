import pytest
from rest_framework.test import APIClient

from apps.audit.models import AuditEvent
from apps.common.choices import Decision, RequestStatus
from apps.purchase_requests.models import PurchaseRequest
from apps.users.models import Role, RoleCode, User


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def auditor() -> User:
    user = User.objects.create_user(
        username="audit-api-auditor",
        email="audit-api-auditor@example.com",
        password="password",
    )
    assign_role(user, RoleCode.AUDITOR)
    return user


@pytest.fixture
def requester() -> User:
    user = User.objects.create_user(
        username="audit-api-requester",
        email="audit-api-requester@example.com",
        password="password",
    )
    assign_role(user, RoleCode.REQUESTER)
    return user


@pytest.mark.django_db
def test_audit_events_require_authentication(api_client):
    response = api_client.get("/api/audit/events/")

    assert response.status_code in {401, 403}


@pytest.mark.django_db
def test_requester_cannot_list_audit_events(api_client, requester):
    api_client.force_authenticate(user=requester)

    response = api_client.get("/api/audit/events/")

    assert response.status_code == 403


@pytest.mark.django_db
def test_auditor_can_list_audit_events(api_client, auditor, requester):
    purchase_request = PurchaseRequest.objects.create(
        title="Audited request",
        requester=requester,
        status=RequestStatus.IN_REVIEW,
        decision=Decision.REQUIRES_REVIEW,
    )
    AuditEvent.objects.create(
        actor=requester,
        action="REQUEST_SUBMITTED",
        resource_type="PurchaseRequest",
        resource_id=purchase_request.id,
        request=purchase_request,
        metadata={"previous_status": RequestStatus.DRAFT},
    )
    api_client.force_authenticate(user=auditor)

    response = api_client.get("/api/audit/events/")

    assert response.status_code == 200
    payload = response.json()
    assert payload["count"] == 1
    event = payload["results"][0]
    assert event["action"] == "REQUEST_SUBMITTED"
    assert event["resource_type"] == "PurchaseRequest"
    assert event["resource_id"] == str(purchase_request.id)
    assert event["request_id"] == str(purchase_request.id)
    assert event["request_title"] == "Audited request"
    assert event["actor"]["email"] == requester.email
    assert event["metadata"] == {"previous_status": RequestStatus.DRAFT}


@pytest.mark.django_db
def test_audit_events_support_action_and_request_filters(
    api_client,
    auditor,
    requester,
):
    first_request = PurchaseRequest.objects.create(
        title="First audited request",
        requester=requester,
    )
    second_request = PurchaseRequest.objects.create(
        title="Second audited request",
        requester=requester,
    )
    AuditEvent.objects.create(
        actor=requester,
        action="REQUEST_SUBMITTED",
        resource_type="PurchaseRequest",
        resource_id=first_request.id,
        request=first_request,
    )
    AuditEvent.objects.create(
        actor=auditor,
        action="REQUEST_REVIEWED",
        resource_type="PurchaseRequest",
        resource_id=second_request.id,
        request=second_request,
    )
    api_client.force_authenticate(user=auditor)

    response = api_client.get(
        "/api/audit/events/",
        {"action": "REQUEST_REVIEWED", "request": str(second_request.id)},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["count"] == 1
    assert payload["results"][0]["action"] == "REQUEST_REVIEWED"
    assert payload["results"][0]["request_id"] == str(second_request.id)


@pytest.mark.django_db
def test_auditor_can_export_audit_events(api_client, auditor, requester):
    purchase_request = PurchaseRequest.objects.create(
        title="Exported audited request",
        requester=requester,
    )
    AuditEvent.objects.create(
        actor=requester,
        action="REQUEST_SUBMITTED",
        resource_type="PurchaseRequest",
        resource_id=purchase_request.id,
        request=purchase_request,
        metadata={"previous_status": RequestStatus.DRAFT},
    )
    api_client.force_authenticate(user=auditor)

    response = api_client.get("/api/audit/events/export/")

    assert response.status_code == 200
    assert response.headers["Content-Disposition"] == (
        'attachment; filename="audit-events.json"'
    )
    payload = response.json()
    assert payload["generated_by"] == str(auditor.id)
    assert payload["count"] == 1
    assert payload["results"][0]["action"] == "REQUEST_SUBMITTED"
    assert payload["results"][0]["metadata"] == {"previous_status": RequestStatus.DRAFT}


def assign_role(user: User, role_code: RoleCode) -> None:
    role, _created = Role.objects.get_or_create(
        code=role_code,
        defaults={"name": role_code.label},
    )
    user.roles.add(role)
