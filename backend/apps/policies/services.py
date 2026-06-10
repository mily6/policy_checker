from django.db import transaction
from django.db.models import Max
from django.utils import timezone

from apps.audit.models import AuditEvent
from apps.common.choices import PolicyStatus
from apps.policies.models import Policy, PolicyVersion
from apps.rules.models import Rule


class PolicyLifecycleError(ValueError):
    pass


@transaction.atomic
def create_policy_with_initial_version(
    *,
    name: str,
    description: str,
    domain: str,
    owner,
) -> Policy:
    policy = Policy.objects.create(
        name=name,
        description=description,
        domain=domain,
        status=PolicyStatus.DRAFT,
        owner=owner,
    )
    version = PolicyVersion.objects.create(
        policy=policy,
        version_number=1,
        status=PolicyStatus.DRAFT,
        author=owner,
        change_summary="Initial draft version.",
    )
    policy.current_version = version
    policy.save(update_fields=["current_version", "updated_at"])
    create_audit_event("POLICY_CREATED", policy, owner, {"version": 1})

    return policy


@transaction.atomic
def create_policy_version(
    *,
    policy: Policy,
    author,
    change_summary: str = "",
    clone_from_current: bool = True,
) -> PolicyVersion:
    if policy.status == PolicyStatus.ARCHIVED:
        raise PolicyLifecycleError("Archived policies cannot receive new versions.")

    next_version = get_next_version_number(policy)
    version = PolicyVersion.objects.create(
        policy=policy,
        version_number=next_version,
        status=PolicyStatus.DRAFT,
        author=author,
        change_summary=change_summary,
    )

    if clone_from_current and policy.current_version_id:
        clone_rules(policy.current_version, version)

    create_audit_event(
        "POLICY_VERSION_CREATED",
        policy,
        author,
        {"version_id": str(version.id), "version": version.version_number},
    )
    return version


@transaction.atomic
def submit_policy_version_for_review(version: PolicyVersion, actor) -> PolicyVersion:
    if version.status != PolicyStatus.DRAFT:
        raise PolicyLifecycleError("Only draft policy versions can be sent to review.")

    version.status = PolicyStatus.IN_REVIEW
    version.save(update_fields=["status", "updated_at"])

    if not has_active_published_version(version.policy, exclude_version=version):
        version.policy.status = PolicyStatus.IN_REVIEW
        version.policy.save(update_fields=["status", "updated_at"])

    create_audit_event(
        "POLICY_VERSION_SUBMITTED_FOR_REVIEW",
        version.policy,
        actor,
        {"version_id": str(version.id), "version": version.version_number},
    )
    return version


@transaction.atomic
def publish_policy_version(version: PolicyVersion, actor) -> PolicyVersion:
    if version.status != PolicyStatus.IN_REVIEW:
        raise PolicyLifecycleError("Only policy versions in review can be published.")

    now = timezone.now()
    archive_previous_published_versions(version, now)

    version.status = PolicyStatus.PUBLISHED
    if version.effective_from is None:
        version.effective_from = now
    version.effective_to = None
    version.save(
        update_fields=["status", "effective_from", "effective_to", "updated_at"]
    )

    policy = version.policy
    policy.status = PolicyStatus.PUBLISHED
    policy.current_version = version
    policy.save(update_fields=["status", "current_version", "updated_at"])

    create_audit_event(
        "POLICY_VERSION_PUBLISHED",
        policy,
        actor,
        {"version_id": str(version.id), "version": version.version_number},
    )
    return version


@transaction.atomic
def reject_policy_version(
    version: PolicyVersion,
    actor,
    reason: str = "",
) -> PolicyVersion:
    if version.status != PolicyStatus.IN_REVIEW:
        raise PolicyLifecycleError("Only policy versions in review can be rejected.")

    version.status = PolicyStatus.ARCHIVED
    version.effective_to = timezone.now()
    version.save(update_fields=["status", "effective_to", "updated_at"])

    if version.policy.current_version_id == version.id:
        version.policy.status = PolicyStatus.ARCHIVED
        version.policy.save(update_fields=["status", "updated_at"])

    create_audit_event(
        "POLICY_VERSION_REJECTED",
        version.policy,
        actor,
        {
            "version_id": str(version.id),
            "version": version.version_number,
            "reason": reason,
        },
    )
    return version


@transaction.atomic
def archive_policy(policy: Policy, actor) -> Policy:
    now = timezone.now()
    PolicyVersion.objects.filter(policy=policy).exclude(
        status=PolicyStatus.ARCHIVED
    ).update(status=PolicyStatus.ARCHIVED, effective_to=now)

    policy.status = PolicyStatus.ARCHIVED
    policy.save(update_fields=["status", "updated_at"])
    create_audit_event("POLICY_ARCHIVED", policy, actor, {})
    return policy


@transaction.atomic
def archive_policy_version(version: PolicyVersion, actor) -> PolicyVersion:
    if version.status == PolicyStatus.ARCHIVED:
        return version

    version.status = PolicyStatus.ARCHIVED
    version.effective_to = timezone.now()
    version.save(update_fields=["status", "effective_to", "updated_at"])

    if version.policy.current_version_id == version.id:
        version.policy.status = PolicyStatus.ARCHIVED
        version.policy.save(update_fields=["status", "updated_at"])

    create_audit_event(
        "POLICY_VERSION_ARCHIVED",
        version.policy,
        actor,
        {"version_id": str(version.id), "version": version.version_number},
    )
    return version


@transaction.atomic
def unarchive_policy_version(
    version: PolicyVersion,
    actor,
    comment: str,
) -> PolicyVersion:
    if version.status != PolicyStatus.ARCHIVED:
        raise PolicyLifecycleError("Only archived policy versions can be unarchived.")

    version.status = PolicyStatus.IN_REVIEW
    version.effective_from = None
    version.effective_to = None
    version.save(
        update_fields=["status", "effective_from", "effective_to", "updated_at"]
    )

    policy = version.policy
    if not has_active_published_version(policy, exclude_version=version):
        policy.status = PolicyStatus.IN_REVIEW
        policy.current_version = version
        policy.save(update_fields=["status", "current_version", "updated_at"])

    create_audit_event(
        "POLICY_VERSION_UNARCHIVED",
        policy,
        actor,
        {
            "version_id": str(version.id),
            "version": version.version_number,
            "comment": comment,
        },
    )
    return version


def get_next_version_number(policy: Policy) -> int:
    current_max = policy.versions.aggregate(max_version=Max("version_number"))[
        "max_version"
    ]
    return (current_max or 0) + 1


def clone_rules(source_version: PolicyVersion, target_version: PolicyVersion) -> None:
    rules = [
        Rule(
            policy_version=target_version,
            name=rule.name,
            description=rule.description,
            severity=rule.severity,
            condition_joiner=rule.condition_joiner,
            condition=rule.condition,
            effect=rule.effect,
            reason=rule.reason,
            enabled=rule.enabled,
            priority=rule.priority,
        )
        for rule in source_version.rules.all()
    ]
    Rule.objects.bulk_create(rules)


def archive_previous_published_versions(version: PolicyVersion, effective_to) -> None:
    PolicyVersion.objects.filter(
        policy=version.policy,
        status=PolicyStatus.PUBLISHED,
    ).exclude(id=version.id).update(
        status=PolicyStatus.ARCHIVED,
        effective_to=effective_to,
    )


def has_active_published_version(
    policy: Policy,
    exclude_version: PolicyVersion | None = None,
) -> bool:
    queryset = policy.versions.filter(status=PolicyStatus.PUBLISHED)
    if exclude_version is not None:
        queryset = queryset.exclude(id=exclude_version.id)

    return queryset.exists()


def create_audit_event(action: str, policy: Policy, actor, metadata: dict) -> None:
    AuditEvent.objects.create(
        actor=actor,
        action=action,
        resource_type="Policy",
        resource_id=policy.id,
        metadata=metadata,
    )
