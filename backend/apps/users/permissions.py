from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.users.models import RoleCode


def is_admin_user(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and (user.is_superuser or user.has_role(RoleCode.ADMIN))
    )


def has_any_role(user, *role_codes: RoleCode | str) -> bool:
    if not user or not user.is_authenticated:
        return False
    if is_admin_user(user):
        return True

    return user.roles.filter(code__in=role_codes).exists()


class AdminOnlyPermission(BasePermission):
    def has_permission(self, request, view) -> bool:
        return is_admin_user(request.user)


def can_manage_policy(user, policy) -> bool:
    return is_admin_user(user) or (
        has_any_role(user, RoleCode.POLICY_OWNER) and policy.owner_id == user.id
    )


def can_manage_policy_version(user, policy_version) -> bool:
    return can_manage_policy(user, policy_version.policy)


def is_request_participant(user, purchase_request) -> bool:
    if not user or not user.is_authenticated:
        return False

    return user.id in {
        purchase_request.requester_id,
        purchase_request.business_owner_id,
        purchase_request.budget_owner_id,
    }


class PurchaseRequestPermission(BasePermission):
    def has_permission(self, request, view) -> bool:
        if not request.user or not request.user.is_authenticated:
            return False

        if request.method in SAFE_METHODS:
            return has_any_role(
                request.user,
                RoleCode.REQUESTER,
                RoleCode.REVIEWER,
                RoleCode.AUDITOR,
            )

        if view.action == "create":
            return has_any_role(request.user, RoleCode.REQUESTER)
        if view.action in {"update", "partial_update", "submit"}:
            return has_any_role(request.user, RoleCode.REQUESTER)
        if view.action == "review":
            return has_any_role(request.user, RoleCode.REVIEWER)
        if view.action in {"comments", "attachments"}:
            return has_any_role(request.user, RoleCode.REQUESTER, RoleCode.REVIEWER)

        return is_admin_user(request.user)

    def has_object_permission(self, request, view, obj) -> bool:
        if is_admin_user(request.user):
            return True

        if request.method in SAFE_METHODS:
            return (
                has_any_role(request.user, RoleCode.REVIEWER, RoleCode.AUDITOR)
                or is_request_participant(request.user, obj)
            )

        if view.action in {"update", "partial_update", "submit"}:
            return obj.requester_id == request.user.id
        if view.action == "review":
            return has_any_role(request.user, RoleCode.REVIEWER)
        if view.action in {"comments", "attachments"}:
            return has_any_role(request.user, RoleCode.REVIEWER) or (
                is_request_participant(request.user, obj)
            )

        return False


class PolicyPermission(BasePermission):
    def has_permission(self, request, view) -> bool:
        if not request.user or not request.user.is_authenticated:
            return False

        if request.method in SAFE_METHODS:
            return has_any_role(
                request.user,
                RoleCode.POLICY_OWNER,
                RoleCode.POLICY_APPROVER,
            )
        if view.action == "create":
            return has_any_role(request.user, RoleCode.POLICY_OWNER)
        if view.action in {"update", "partial_update", "create_version"}:
            return has_any_role(request.user, RoleCode.POLICY_OWNER)
        if view.action == "submit_for_review":
            return has_any_role(request.user, RoleCode.POLICY_OWNER)
        if view.action == "archive":
            return has_any_role(request.user, RoleCode.POLICY_APPROVER)

        return is_admin_user(request.user)

    def has_object_permission(self, request, view, obj) -> bool:
        if request.method in SAFE_METHODS:
            return self.has_permission(request, view)
        if view.action in {"update", "partial_update", "create_version"}:
            return can_manage_policy(request.user, obj)
        if view.action == "submit_for_review":
            return can_manage_policy(request.user, obj)
        if view.action == "archive":
            return has_any_role(request.user, RoleCode.POLICY_APPROVER)

        return is_admin_user(request.user)


class PolicyVersionPermission(BasePermission):
    def has_permission(self, request, view) -> bool:
        if not request.user or not request.user.is_authenticated:
            return False

        if request.method in SAFE_METHODS:
            return has_any_role(
                request.user,
                RoleCode.POLICY_OWNER,
                RoleCode.POLICY_APPROVER,
            )
        if view.action == "create":
            return has_any_role(request.user, RoleCode.POLICY_OWNER)
        if view.action in {"update", "partial_update", "submit_for_review"}:
            return has_any_role(request.user, RoleCode.POLICY_OWNER)
        if view.action in {"publish", "reject", "archive", "unarchive"}:
            return has_any_role(request.user, RoleCode.POLICY_APPROVER)

        return is_admin_user(request.user)

    def has_object_permission(self, request, view, obj) -> bool:
        if request.method in SAFE_METHODS:
            return self.has_permission(request, view)
        if view.action in {"update", "partial_update", "submit_for_review"}:
            return can_manage_policy_version(request.user, obj)
        if view.action in {"publish", "reject", "archive", "unarchive"}:
            return has_any_role(request.user, RoleCode.POLICY_APPROVER)

        return is_admin_user(request.user)


class RulePermission(BasePermission):
    def has_permission(self, request, view) -> bool:
        if not request.user or not request.user.is_authenticated:
            return False

        if request.method in SAFE_METHODS:
            return has_any_role(
                request.user,
                RoleCode.POLICY_OWNER,
                RoleCode.POLICY_APPROVER,
            )

        if view.action == "test":
            return has_any_role(request.user, RoleCode.POLICY_OWNER)

        return has_any_role(request.user, RoleCode.POLICY_OWNER)

    def has_object_permission(self, request, view, obj) -> bool:
        if request.method in SAFE_METHODS:
            return self.has_permission(request, view)

        return can_manage_policy_version(request.user, obj.policy_version)
