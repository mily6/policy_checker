import pytest
from rest_framework.test import APIClient

from apps.audit.models import AuditEvent
from apps.system.models import DomainDictionaryEntry, SystemConfiguration
from apps.users.models import Role, RoleCode, User


@pytest.mark.django_db
def test_health_check(client):
    response = client.get("/api/health/")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "policy-checker-api",
        "version": "0.1.0",
    }


@pytest.mark.django_db
def test_admin_can_manage_domain_dictionaries_and_configuration():
    api_client = APIClient()
    admin = User.objects.create_user(
        username="system-admin-api",
        email="system-admin-api@example.com",
        password="password",
    )
    assign_role(admin, RoleCode.ADMIN)
    api_client.force_authenticate(user=admin)

    dictionary_response = api_client.post(
        "/api/admin/domain-dictionaries/",
        {
            "dictionary": "POLICY_DOMAIN",
            "code": "LEGAL",
            "label": "Legal",
            "description": "Legal policy domain.",
            "is_active": True,
            "sort_order": 90,
        },
        format="json",
    )

    assert dictionary_response.status_code == 201
    dictionary_entry = DomainDictionaryEntry.objects.get(code="LEGAL")
    assert dictionary_entry.label == "Legal"

    configuration_response = api_client.post(
        "/api/admin/system-configuration/",
        {
            "key": "review_sla_hours",
            "value": {"hours": 48},
            "description": "Default review SLA.",
            "is_public": False,
        },
        format="json",
    )

    assert configuration_response.status_code == 201
    configuration = SystemConfiguration.objects.get(key="review_sla_hours")
    assert configuration.value == {"hours": 48}
    assert configuration.updated_by == admin
    assert AuditEvent.objects.filter(
        action="ADMIN_DICTIONARY_ENTRY_CREATED"
    ).exists()
    assert AuditEvent.objects.filter(
        action="ADMIN_SYSTEM_CONFIGURATION_CREATED"
    ).exists()


@pytest.mark.django_db
def test_domain_dictionary_management_requires_admin():
    api_client = APIClient()
    requester = User.objects.create_user(
        username="system-requester-api",
        email="system-requester-api@example.com",
        password="password",
    )
    assign_role(requester, RoleCode.REQUESTER)
    api_client.force_authenticate(user=requester)

    response = api_client.get("/api/admin/domain-dictionaries/")

    assert response.status_code == 403


def assign_role(user: User, role_code: RoleCode) -> None:
    role, _created = Role.objects.get_or_create(
        code=role_code,
        defaults={"name": role_code.label},
    )
    user.roles.add(role)
