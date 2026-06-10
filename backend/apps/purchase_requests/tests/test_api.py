from io import StringIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from rest_framework.test import APIClient

from apps.attachments.models import RequestAttachment
from apps.audit.models import AuditEvent
from apps.comments.models import RequestComment
from apps.common.choices import Decision, RequestStatus
from apps.evaluations.models import PolicyEvaluation
from apps.overrides.models import ManualOverride
from apps.purchase_requests.models import PurchaseRequest
from apps.users.models import Role, RoleCode, User


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def requester() -> User:
    user = User.objects.create_user(
        username="requester-api",
        email="requester-api@example.com",
        password="password",
    )
    assign_role(user, RoleCode.REQUESTER)
    return user


@pytest.fixture
def reviewer() -> User:
    user = User.objects.create_user(
        username="reviewer-api",
        email="reviewer-api@example.com",
        password="password",
    )
    assign_role(user, RoleCode.REVIEWER)
    return user


@pytest.fixture
def business_owner() -> User:
    return User.objects.create_user(
        username="business-owner-api",
        email="business-owner-api@example.com",
        password="password",
    )


@pytest.fixture
def budget_owner() -> User:
    return User.objects.create_user(
        username="budget-owner-api",
        email="budget-owner-api@example.com",
        password="password",
    )


@pytest.mark.django_db
def test_purchase_request_list_requires_authentication(api_client):
    response = api_client.get("/api/requests/")

    assert response.status_code in {401, 403}


@pytest.mark.django_db
def test_create_incomplete_draft_assigns_requester(api_client, requester):
    api_client.force_authenticate(user=requester)

    response = api_client.post("/api/requests/", {"title": "Draft SaaS request"})

    assert response.status_code == 201
    payload = response.json()
    assert payload["title"] == "Draft SaaS request"
    assert payload["status"] == RequestStatus.DRAFT
    assert payload["requester"]["email"] == requester.email
    assert "description" in payload["missing_submit_fields"]


@pytest.mark.django_db
def test_user_without_requester_role_cannot_create_request(api_client):
    user = User.objects.create_user(
        username="no-role-api",
        email="no-role-api@example.com",
        password="password",
    )
    api_client.force_authenticate(user=user)

    response = api_client.post("/api/requests/", {"title": "Blocked draft"})

    assert response.status_code == 403


@pytest.mark.django_db
def test_submit_incomplete_draft_returns_missing_fields(api_client, requester):
    api_client.force_authenticate(user=requester)
    purchase_request = PurchaseRequest.objects.create(
        title="Incomplete draft",
        requester=requester,
    )

    response = api_client.post(f"/api/requests/{purchase_request.id}/submit/")

    assert response.status_code == 400
    payload = response.json()
    assert "missing_fields" in payload
    assert "description" in payload["missing_fields"]
    assert "business_owner" in payload["missing_fields"]


@pytest.mark.django_db
def test_submit_complete_request_changes_status(
    api_client,
    requester,
    business_owner,
    budget_owner,
):
    api_client.force_authenticate(user=requester)
    create_response = api_client.post(
        "/api/requests/",
        full_request_payload(business_owner, budget_owner),
        format="json",
    )
    request_id = create_response.json()["id"]

    response = api_client.post(f"/api/requests/{request_id}/submit/")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == RequestStatus.AUTO_APPROVED
    assert payload["decision"] == Decision.APPROVED
    assert payload["submitted_at"] is not None
    assert payload["missing_submit_fields"] == []
    assert payload["input_data"]["category"] == "SAAS"
    assert payload["latest_evaluation"]["decision"] == Decision.APPROVED

    assert PolicyEvaluation.objects.filter(request_id=request_id).count() == 1
    assert AuditEvent.objects.filter(request_id=request_id).count() == 2


@pytest.mark.django_db
def test_submit_runs_demo_policy_evaluation_and_audit_trail(
    api_client,
    requester,
    business_owner,
    budget_owner,
):
    call_command("seed_demo", stdout=StringIO())
    api_client.force_authenticate(user=requester)
    create_response = api_client.post(
        "/api/requests/",
        full_request_payload(business_owner, budget_owner),
        format="json",
    )
    request_id = create_response.json()["id"]

    response = api_client.post(f"/api/requests/{request_id}/submit/")

    assert response.status_code == 200
    payload = response.json()
    assert payload["decision"] == Decision.MISSING_INFORMATION
    assert payload["status"] == RequestStatus.NEEDS_INFORMATION
    assert payload["latest_evaluation"]["decision"] == Decision.MISSING_INFORMATION

    result_snapshot = payload["latest_evaluation"]["result_snapshot"]
    assert result_snapshot["missing_fields"] == ["dpa_document"]
    assert result_snapshot["required_approvers"] == ["PROCUREMENT_MANAGER", "DPO"]
    assert len(result_snapshot["applied_policy_versions"]) == 4
    assert payload["latest_evaluation"]["input_snapshot"]["category"] == "SAAS"
    assert any(
        rule_match["matched"]
        and rule_match["rule_name"]
        == "DPA is required when vendor processes personal data"
        for rule_match in payload["latest_evaluation"]["rule_matches"]
    )

    evaluation = PolicyEvaluation.objects.get(request_id=request_id)
    assert evaluation.rule_matches.count() == 6
    assert evaluation.rule_matches.filter(matched=True).count() == 3
    assert AuditEvent.objects.filter(request_id=request_id).count() == 2
    assert AuditEvent.objects.filter(
        request_id=request_id,
        action="REQUEST_EVALUATED",
        metadata__decision=Decision.MISSING_INFORMATION,
    ).exists()


@pytest.mark.django_db
def test_requester_can_resubmit_after_uploading_missing_dpa_document(
    api_client,
    requester,
    business_owner,
    budget_owner,
    settings,
    tmp_path,
):
    settings.MEDIA_ROOT = tmp_path
    call_command("seed_demo", stdout=StringIO())
    api_client.force_authenticate(user=requester)
    create_response = api_client.post(
        "/api/requests/",
        full_request_payload(business_owner, budget_owner),
        format="json",
    )
    request_id = create_response.json()["id"]
    first_submit_response = api_client.post(f"/api/requests/{request_id}/submit/")
    assert first_submit_response.json()["status"] == RequestStatus.NEEDS_INFORMATION

    dpa_file = SimpleUploadedFile(
        "signed-dpa.txt",
        b"signed dpa",
        content_type="text/plain",
    )
    upload_response = api_client.post(
        f"/api/requests/{request_id}/attachments/",
        {
            "file": dpa_file,
            "attachment_type": "DPA",
            "description": "Signed DPA from vendor.",
        },
        format="multipart",
    )
    assert upload_response.status_code == 201

    second_submit_response = api_client.post(f"/api/requests/{request_id}/submit/")

    assert second_submit_response.status_code == 200
    payload = second_submit_response.json()
    assert payload["status"] == RequestStatus.IN_REVIEW
    assert payload["decision"] == Decision.REQUIRES_REVIEW
    assert payload["input_data"]["dpa_document"] is True
    result_snapshot = payload["latest_evaluation"]["result_snapshot"]
    assert "dpa_document" not in result_snapshot["missing_fields"]
    assert result_snapshot["required_approvers"] == ["PROCUREMENT_MANAGER", "DPO"]

    assert PolicyEvaluation.objects.filter(request_id=request_id).count() == 2
    history_response = api_client.get(f"/api/requests/{request_id}/evaluations/")
    assert history_response.status_code == 200
    history = history_response.json()
    assert len(history) == 2
    assert history[0]["decision"] == Decision.REQUIRES_REVIEW
    assert history[1]["decision"] == Decision.MISSING_INFORMATION
    assert len(history[0]["rule_matches"]) == 6
    assert AuditEvent.objects.filter(
        request_id=request_id,
        action="REQUEST_ATTACHMENT_ADDED",
        metadata__attachment_type="DPA",
    ).exists()


@pytest.mark.django_db
def test_list_supports_filters(api_client, requester, business_owner):
    api_client.force_authenticate(user=requester)
    PurchaseRequest.objects.create(
        title="Acme SaaS",
        requester=requester,
        business_owner=business_owner,
        category="SAAS",
        vendor_name="Acme Analytics",
        status=RequestStatus.DRAFT,
    )
    PurchaseRequest.objects.create(
        title="Hardware",
        requester=requester,
        business_owner=business_owner,
        category="HARDWARE",
        vendor_name="Laptop Store",
        status=RequestStatus.SUBMITTED,
    )

    response = api_client.get(
        "/api/requests/",
        {"status": RequestStatus.DRAFT, "vendor": "acme", "category": "SAAS"},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["count"] == 1
    assert payload["results"][0]["title"] == "Acme SaaS"


@pytest.mark.django_db
def test_requester_sees_only_own_requests(
    api_client,
    requester,
    business_owner,
    reviewer,
):
    other_requester = User.objects.create_user(
        username="other-requester-api",
        email="other-requester-api@example.com",
        password="password",
    )
    assign_role(other_requester, RoleCode.REQUESTER)
    PurchaseRequest.objects.create(
        title="Own request",
        requester=requester,
        business_owner=business_owner,
    )
    PurchaseRequest.objects.create(
        title="Other request",
        requester=other_requester,
        business_owner=business_owner,
    )

    api_client.force_authenticate(user=requester)
    requester_response = api_client.get("/api/requests/")
    assert requester_response.status_code == 200
    assert requester_response.json()["count"] == 1
    assert requester_response.json()["results"][0]["title"] == "Own request"

    api_client.force_authenticate(user=reviewer)
    reviewer_response = api_client.get("/api/requests/")
    assert reviewer_response.status_code == 200
    assert reviewer_response.json()["count"] == 2


@pytest.mark.django_db
def test_request_participant_can_read_but_not_edit_assigned_request(
    api_client,
    requester,
):
    other_requester = User.objects.create_user(
        username="assigned-request-owner-api",
        email="assigned-request-owner-api@example.com",
        password="password",
    )
    assign_role(other_requester, RoleCode.REQUESTER)
    assigned_request = PurchaseRequest.objects.create(
        title="Assigned participant request",
        requester=other_requester,
        business_owner=requester,
        status=RequestStatus.DRAFT,
    )
    PurchaseRequest.objects.create(
        title="Unrelated request",
        requester=other_requester,
        status=RequestStatus.DRAFT,
    )
    api_client.force_authenticate(user=requester)

    list_response = api_client.get("/api/requests/")
    detail_response = api_client.get(f"/api/requests/{assigned_request.id}/")
    edit_response = api_client.patch(
        f"/api/requests/{assigned_request.id}/",
        {"title": "Participant edit blocked"},
        format="json",
    )

    assert list_response.status_code == 200
    assert list_response.json()["count"] == 1
    assert list_response.json()["results"][0]["title"] == "Assigned participant request"
    assert detail_response.status_code == 200
    assert edit_response.status_code == 403


@pytest.mark.django_db
def test_submitted_request_cannot_be_edited(api_client, requester, business_owner):
    api_client.force_authenticate(user=requester)
    purchase_request = PurchaseRequest.objects.create(
        title="Submitted request",
        requester=requester,
        business_owner=business_owner,
        status=RequestStatus.SUBMITTED,
    )

    response = api_client.patch(
        f"/api/requests/{purchase_request.id}/",
        {"title": "Changed title"},
        format="json",
    )

    assert response.status_code == 400
    assert "cannot be edited" in response.json()["detail"]


@pytest.mark.django_db
def test_reviewer_can_manually_approve_request(api_client, requester, reviewer):
    purchase_request = PurchaseRequest.objects.create(
        title="Reviewable request",
        requester=requester,
        status=RequestStatus.IN_REVIEW,
        decision=Decision.REQUIRES_REVIEW,
    )
    api_client.force_authenticate(user=reviewer)

    response = api_client.post(
        f"/api/requests/{purchase_request.id}/review/",
        {
            "action": "APPROVE",
            "comment": "Business justification is sufficient.",
            "reason": "Reviewer approval",
        },
        format="json",
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == RequestStatus.APPROVED
    assert payload["decision"] == Decision.APPROVED
    assert RequestComment.objects.filter(request=purchase_request).count() == 1
    assert ManualOverride.objects.filter(
        request=purchase_request,
        original_decision=Decision.REQUIRES_REVIEW,
        new_decision=Decision.APPROVED,
        created_by=reviewer,
    ).exists()
    assert AuditEvent.objects.filter(
        request=purchase_request,
        action="REQUEST_REVIEWED",
        metadata__review_action="APPROVE",
    ).exists()


@pytest.mark.django_db
def test_reviewer_can_request_more_information(api_client, requester, reviewer):
    purchase_request = PurchaseRequest.objects.create(
        title="Needs clarification",
        requester=requester,
        status=RequestStatus.IN_REVIEW,
        decision=Decision.REQUIRES_REVIEW,
    )
    api_client.force_authenticate(user=reviewer)

    response = api_client.post(
        f"/api/requests/{purchase_request.id}/review/",
        {
            "action": "REQUEST_INFORMATION",
            "comment": "Upload the security questionnaire before approval.",
        },
        format="json",
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == RequestStatus.NEEDS_INFORMATION
    assert payload["decision"] == Decision.MISSING_INFORMATION


@pytest.mark.django_db
def test_reviewer_can_approve_with_exception_and_attachment(
    api_client,
    requester,
    reviewer,
    business_owner,
    settings,
    tmp_path,
):
    settings.MEDIA_ROOT = tmp_path
    purchase_request = PurchaseRequest.objects.create(
        title="Exception approval request",
        requester=requester,
        status=RequestStatus.IN_REVIEW,
        decision=Decision.REQUIRES_REVIEW,
    )
    attachment = RequestAttachment.objects.create(
        request=purchase_request,
        uploaded_by=reviewer,
        attachment_type="APPROVAL_MAIL",
        file=SimpleUploadedFile(
            "exception-approval.txt",
            b"approval evidence",
            content_type="text/plain",
        ),
        original_filename="exception-approval.txt",
        content_type="text/plain",
        size_bytes=len(b"approval evidence"),
    )
    api_client.force_authenticate(user=reviewer)

    response = api_client.post(
        f"/api/requests/{purchase_request.id}/review/",
        {
            "action": "APPROVE_WITH_EXCEPTION",
            "comment": "Approved as a controlled exception.",
            "reason": "Business owner accepted residual risk",
            "approved_by_id": str(business_owner.id),
            "attachment_id": str(attachment.id),
            "visibility": "INTERNAL",
        },
        format="json",
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == RequestStatus.APPROVED_WITH_EXCEPTION
    assert payload["decision"] == Decision.APPROVED
    override = ManualOverride.objects.get(request=purchase_request)
    assert override.original_decision == Decision.REQUIRES_REVIEW
    assert override.new_decision == Decision.APPROVED
    assert override.approved_by == business_owner
    assert override.attachment == attachment
    assert RequestComment.objects.get(request=purchase_request).visibility == "INTERNAL"
    assert AuditEvent.objects.filter(
        request=purchase_request,
        action="REQUEST_REVIEWED",
        metadata__review_action="APPROVE_WITH_EXCEPTION",
        metadata__approved_by_id=str(business_owner.id),
        metadata__attachment_id=str(attachment.id),
    ).exists()


@pytest.mark.django_db
def test_reviewer_cannot_review_request_waiting_for_requester(
    api_client,
    requester,
    reviewer,
):
    purchase_request = PurchaseRequest.objects.create(
        title="Waiting for requester evidence",
        requester=requester,
        status=RequestStatus.NEEDS_INFORMATION,
        decision=Decision.MISSING_INFORMATION,
    )
    api_client.force_authenticate(user=reviewer)

    response = api_client.post(
        f"/api/requests/{purchase_request.id}/review/",
        {
            "action": "APPROVE",
            "comment": "Should wait for requester.",
            "reason": "Premature approval",
        },
        format="json",
    )

    assert response.status_code == 400
    assert "cannot be reviewed" in response.json()["detail"]


@pytest.mark.django_db
def test_requester_cannot_review_request(api_client, requester):
    purchase_request = PurchaseRequest.objects.create(
        title="Requester cannot approve",
        requester=requester,
        status=RequestStatus.IN_REVIEW,
        decision=Decision.REQUIRES_REVIEW,
    )
    api_client.force_authenticate(user=requester)

    response = api_client.post(
        f"/api/requests/{purchase_request.id}/review/",
        {"action": "APPROVE", "comment": "Approve myself."},
        format="json",
    )

    assert response.status_code == 403


@pytest.mark.django_db
def test_reviewer_can_list_manual_overrides_after_review(
    api_client,
    requester,
    reviewer,
):
    purchase_request = PurchaseRequest.objects.create(
        title="Reviewed override request",
        requester=requester,
        status=RequestStatus.IN_REVIEW,
        decision=Decision.REQUIRES_REVIEW,
    )
    api_client.force_authenticate(user=reviewer)
    api_client.post(
        f"/api/requests/{purchase_request.id}/review/",
        {
            "action": "APPROVE",
            "comment": "Approved with sufficient context.",
            "reason": "Reviewer approval",
        },
        format="json",
    )

    response = api_client.get(f"/api/requests/{purchase_request.id}/overrides/")

    assert response.status_code == 200
    payload = response.json()
    assert len(payload) == 1
    assert payload[0]["original_decision"] == Decision.REQUIRES_REVIEW
    assert payload[0]["new_decision"] == Decision.APPROVED
    assert payload[0]["reason"] == "Reviewer approval"
    assert payload[0]["created_by"]["email"] == reviewer.email
    assert payload[0]["approved_by"]["email"] == reviewer.email


@pytest.mark.django_db
def test_requester_cannot_list_other_request_overrides(
    api_client,
    requester,
    reviewer,
):
    other_requester = User.objects.create_user(
        username="override-other-requester",
        email="override-other-requester@example.com",
        password="password",
    )
    assign_role(other_requester, RoleCode.REQUESTER)
    purchase_request = PurchaseRequest.objects.create(
        title="Other requester override",
        requester=other_requester,
        status=RequestStatus.APPROVED,
        decision=Decision.APPROVED,
    )
    ManualOverride.objects.create(
        request=purchase_request,
        original_decision=Decision.REQUIRES_REVIEW,
        new_decision=Decision.APPROVED,
        reason="Reviewer approval",
        comment="Approved.",
        created_by=reviewer,
        approved_by=reviewer,
    )
    api_client.force_authenticate(user=requester)

    response = api_client.get(f"/api/requests/{purchase_request.id}/overrides/")

    assert response.status_code == 404


@pytest.mark.django_db
def test_requester_can_add_public_comment_to_own_request(api_client, requester):
    purchase_request = PurchaseRequest.objects.create(
        title="Needs requester response",
        requester=requester,
        status=RequestStatus.NEEDS_INFORMATION,
        decision=Decision.MISSING_INFORMATION,
    )
    api_client.force_authenticate(user=requester)

    response = api_client.post(
        f"/api/requests/{purchase_request.id}/comments/",
        {"body": "Uploaded the requested DPA.", "visibility": "PUBLIC"},
        format="json",
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["body"] == "Uploaded the requested DPA."
    assert payload["author"]["email"] == requester.email
    assert RequestComment.objects.filter(request=purchase_request).count() == 1
    assert AuditEvent.objects.filter(
        request=purchase_request,
        action="REQUEST_COMMENTED",
        metadata__visibility="PUBLIC",
    ).exists()


@pytest.mark.django_db
def test_requester_cannot_create_internal_comment(api_client, requester):
    purchase_request = PurchaseRequest.objects.create(
        title="Internal comment blocked",
        requester=requester,
    )
    api_client.force_authenticate(user=requester)

    response = api_client.post(
        f"/api/requests/{purchase_request.id}/comments/",
        {"body": "Internal note", "visibility": "INTERNAL"},
        format="json",
    )

    assert response.status_code == 403
    assert RequestComment.objects.filter(request=purchase_request).count() == 0


@pytest.mark.django_db
def test_reviewer_can_upload_request_attachment(
    api_client,
    requester,
    reviewer,
    settings,
    tmp_path,
):
    settings.MEDIA_ROOT = tmp_path
    purchase_request = PurchaseRequest.objects.create(
        title="Attachment request",
        requester=requester,
        status=RequestStatus.IN_REVIEW,
        decision=Decision.REQUIRES_REVIEW,
    )
    api_client.force_authenticate(user=reviewer)
    uploaded_file = SimpleUploadedFile(
        "security-questionnaire.txt",
        b"security answers",
        content_type="text/plain",
    )

    response = api_client.post(
        f"/api/requests/{purchase_request.id}/attachments/",
        {
            "file": uploaded_file,
            "attachment_type": "SECURITY_QUESTIONNAIRE",
            "description": "Completed questionnaire.",
        },
        format="multipart",
    )

    assert response.status_code == 201
    payload = response.json()
    assert payload["original_filename"] == "security-questionnaire.txt"
    assert payload["content_type"] == "text/plain"
    assert payload["size_bytes"] == len(b"security answers")
    assert payload["uploaded_by"]["email"] == reviewer.email
    assert RequestAttachment.objects.filter(request=purchase_request).count() == 1
    assert AuditEvent.objects.filter(
        request=purchase_request,
        action="REQUEST_ATTACHMENT_ADDED",
        metadata__attachment_type="SECURITY_QUESTIONNAIRE",
    ).exists()


@pytest.mark.django_db
def test_requester_cannot_comment_on_other_request(api_client, requester):
    other_requester = User.objects.create_user(
        username="comment-other-requester",
        email="comment-other-requester@example.com",
        password="password",
    )
    assign_role(other_requester, RoleCode.REQUESTER)
    purchase_request = PurchaseRequest.objects.create(
        title="Other requester comment blocked",
        requester=other_requester,
    )
    api_client.force_authenticate(user=requester)

    response = api_client.post(
        f"/api/requests/{purchase_request.id}/comments/",
        {"body": "Trying to comment.", "visibility": "PUBLIC"},
        format="json",
    )

    assert response.status_code == 404
    assert RequestComment.objects.filter(request=purchase_request).count() == 0


def full_request_payload(business_owner: User, budget_owner: User) -> dict[str, object]:
    return {
        "title": "SaaS analytics renewal",
        "description": "Annual analytics platform subscription.",
        "type": "NEW_SOFTWARE",
        "category": "SAAS",
        "annual_cost": "8000.00",
        "currency": "EUR",
        "department": "Marketing",
        "business_owner_id": str(business_owner.id),
        "budget_owner_id": str(budget_owner.id),
        "vendor_name": "Acme Analytics",
        "vendor_country": "US",
        "vendor_risk": "UNKNOWN",
        "processes_personal_data": True,
        "data_categories": ["PERSONAL_DATA"],
        "data_classification": "PERSONAL_DATA",
        "has_dpa": False,
        "personal_data_transfer_outside_eea": True,
        "security_questionnaire_required": True,
        "urgency": "NORMAL",
        "justification": "Needed for campaign reporting.",
    }


def assign_role(user: User, role_code: RoleCode) -> None:
    role, _created = Role.objects.get_or_create(
        code=role_code,
        defaults={"name": role_code.label},
    )
    user.roles.add(role)
