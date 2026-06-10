import pytest
from rest_framework.test import APIClient

from apps.audit.models import AuditEvent
from apps.users.models import Role, RoleCode, User


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.mark.django_db
def test_current_user_requires_authentication(api_client):
    response = api_client.get("/api/auth/me/")

    assert response.status_code in {401, 403}


@pytest.mark.django_db
def test_login_returns_current_user_and_session_allows_me(api_client):
    role, _created = Role.objects.get_or_create(
        code=RoleCode.REQUESTER,
        defaults={"name": RoleCode.REQUESTER.label},
    )
    user = User.objects.create_user(
        username="session-requester",
        email="session-requester@example.com",
        password="PolicyChecker123!",
        first_name="Ada",
        last_name="Requester",
    )
    user.roles.add(role)

    login_response = api_client.post(
        "/api/auth/login/",
        {"username": "session-requester", "password": "PolicyChecker123!"},
        format="json",
    )

    assert login_response.status_code == 200
    assert login_response.json()["user"] == {
        "id": str(user.id),
        "username": "session-requester",
        "email": "session-requester@example.com",
        "first_name": "Ada",
        "last_name": "Requester",
        "role_codes": [RoleCode.REQUESTER],
    }

    me_response = api_client.get("/api/auth/me/")
    assert me_response.status_code == 200
    assert me_response.json()["username"] == "session-requester"


@pytest.mark.django_db
def test_login_rejects_invalid_credentials(api_client):
    User.objects.create_user(
        username="bad-login",
        email="bad-login@example.com",
        password="PolicyChecker123!",
    )

    response = api_client.post(
        "/api/auth/login/",
        {"username": "bad-login", "password": "wrong-password"},
        format="json",
    )

    assert response.status_code == 400
    assert "detail" in response.json()


@pytest.mark.django_db
def test_logout_clears_session(api_client):
    User.objects.create_user(
        username="logout-user",
        email="logout-user@example.com",
        password="PolicyChecker123!",
    )
    api_client.post(
        "/api/auth/login/",
        {"username": "logout-user", "password": "PolicyChecker123!"},
        format="json",
    )

    logout_response = api_client.post("/api/auth/logout/")
    assert logout_response.status_code == 204

    me_response = api_client.get("/api/auth/me/")
    assert me_response.status_code in {401, 403}


@pytest.mark.django_db
def test_user_options_require_authentication(api_client):
    response = api_client.get("/api/users/")

    assert response.status_code in {401, 403}


@pytest.mark.django_db
def test_user_options_return_safe_user_summary(api_client):
    requester = User.objects.create_user(
        username="requester-options",
        email="requester-options@example.com",
        password="password",
    )
    owner = User.objects.create_user(
        username="owner-options",
        email="owner-options@example.com",
        password="password",
        first_name="Ada",
        last_name="Owner",
    )
    User.objects.create_user(
        username="inactive-options",
        email="inactive-options@example.com",
        password="password",
        is_active=False,
    )
    role, _created = Role.objects.get_or_create(
        code=RoleCode.REQUESTER,
        defaults={"name": RoleCode.REQUESTER.label},
    )
    owner.roles.add(role)

    api_client.force_authenticate(user=requester)

    response = api_client.get("/api/users/")

    assert response.status_code == 200
    payload = response.json()
    usernames = {item["username"] for item in payload}
    assert "owner-options" in usernames
    assert "inactive-options" not in usernames

    owner_payload = next(
        item for item in payload if item["username"] == "owner-options"
    )
    assert owner_payload == {
        "id": str(owner.id),
        "username": "owner-options",
        "email": "owner-options@example.com",
        "first_name": "Ada",
        "last_name": "Owner",
        "role_codes": [RoleCode.REQUESTER],
    }
    assert "password" not in owner_payload


@pytest.mark.django_db
def test_admin_user_management_requires_admin(api_client):
    requester = User.objects.create_user(
        username="not-admin",
        email="not-admin@example.com",
        password="password",
    )
    assign_role(requester, RoleCode.REQUESTER)
    api_client.force_authenticate(user=requester)

    response = api_client.get("/api/admin/users/")

    assert response.status_code == 403


@pytest.mark.django_db
def test_admin_can_create_and_update_users(api_client):
    admin = User.objects.create_user(
        username="admin-users-api",
        email="admin-users-api@example.com",
        password="password",
    )
    assign_role(admin, RoleCode.ADMIN)
    reviewer_role = ensure_role(RoleCode.REVIEWER)
    api_client.force_authenticate(user=admin)

    create_response = api_client.post(
        "/api/admin/users/",
        {
            "username": "managed-user",
            "email": "managed-user@example.com",
            "first_name": "Managed",
            "last_name": "User",
            "password": "PolicyChecker123!",
            "role_codes": [RoleCode.REQUESTER],
            "is_active": True,
            "is_staff": False,
        },
        format="json",
    )

    assert create_response.status_code == 201
    created_user = User.objects.get(username="managed-user")
    assert created_user.has_role(RoleCode.REQUESTER)
    assert AuditEvent.objects.filter(action="ADMIN_USER_CREATED").exists()

    update_response = api_client.patch(
        f"/api/admin/users/{created_user.id}/",
        {
            "role_codes": [RoleCode.REVIEWER],
            "is_active": False,
        },
        format="json",
    )

    assert update_response.status_code == 200
    created_user.refresh_from_db()
    assert created_user.roles.get() == reviewer_role
    assert created_user.is_active is False
    assert AuditEvent.objects.filter(action="ADMIN_USER_UPDATED").exists()


@pytest.mark.django_db
def test_admin_can_manage_roles(api_client):
    admin = User.objects.create_user(
        username="admin-roles-api",
        email="admin-roles-api@example.com",
        password="password",
    )
    assign_role(admin, RoleCode.ADMIN)
    role = ensure_role(RoleCode.AUDITOR)
    api_client.force_authenticate(user=admin)

    response = api_client.patch(
        f"/api/admin/roles/{role.id}/",
        {"description": "Can inspect audit events."},
        format="json",
    )

    assert response.status_code == 200
    role.refresh_from_db()
    assert role.description == "Can inspect audit events."
    assert AuditEvent.objects.filter(action="ADMIN_ROLE_UPDATED").exists()


def ensure_role(role_code: RoleCode) -> Role:
    role, _created = Role.objects.get_or_create(
        code=role_code,
        defaults={"name": role_code.label},
    )
    return role


def assign_role(user: User, role_code: RoleCode) -> None:
    user.roles.add(ensure_role(role_code))
