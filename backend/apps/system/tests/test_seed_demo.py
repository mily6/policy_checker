from io import StringIO

import pytest
from django.contrib.auth import get_user_model
from django.core.management import call_command

from apps.policies.models import Policy, PolicyVersion
from apps.rules.models import Rule
from apps.users.models import Role, RoleCode


@pytest.mark.django_db
def test_seed_demo_creates_idempotent_demo_data():
    call_command("seed_demo", stdout=StringIO())
    call_command("seed_demo", stdout=StringIO())

    user_model = get_user_model()

    assert Role.objects.count() == 6
    assert user_model.objects.count() == 8
    assert Policy.objects.count() == 4
    assert PolicyVersion.objects.count() == 4
    assert Rule.objects.count() == 6

    requester = user_model.objects.get(username="requester")
    assert requester.has_role(RoleCode.REQUESTER)

    assert Policy.objects.filter(current_version__isnull=False).count() == 4
    assert Rule.objects.filter(enabled=True).count() == 6
