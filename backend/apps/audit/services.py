from uuid import UUID


def build_audit_changes(before: dict, after: dict) -> dict:
    changes = {}
    for field, previous_value in before.items():
        next_value = after.get(field)
        normalized_previous = normalize_audit_value(previous_value)
        normalized_next = normalize_audit_value(next_value)
        if normalized_previous != normalized_next:
            changes[field] = {
                "from": normalized_previous,
                "to": normalized_next,
            }

    return changes


def normalize_audit_value(value):
    if isinstance(value, UUID):
        return str(value)

    if isinstance(value, dict):
        return {key: normalize_audit_value(item) for key, item in value.items()}

    if isinstance(value, (list, tuple)):
        return [normalize_audit_value(item) for item in value]

    return value
