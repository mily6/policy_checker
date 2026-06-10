from django.db import migrations


DICTIONARY_ENTRIES = [
    ("POLICY_DOMAIN", "PROCUREMENT", "Procurement"),
    ("POLICY_DOMAIN", "VENDOR_RISK", "Vendor risk"),
    ("POLICY_DOMAIN", "DATA_SECURITY", "Data security"),
    ("POLICY_DOMAIN", "FINANCE", "Finance"),
    ("POLICY_STATUS", "DRAFT", "Draft"),
    ("POLICY_STATUS", "IN_REVIEW", "In review"),
    ("POLICY_STATUS", "PUBLISHED", "Published"),
    ("POLICY_STATUS", "ARCHIVED", "Archived"),
    ("REQUEST_TYPE", "NEW_VENDOR", "New vendor"),
    ("REQUEST_TYPE", "NEW_SOFTWARE", "New software"),
    ("REQUEST_TYPE", "SOFTWARE_RENEWAL", "Software renewal"),
    ("REQUEST_TYPE", "CONSULTING_SERVICE", "Consulting service"),
    ("REQUEST_TYPE", "HARDWARE_PURCHASE", "Hardware purchase"),
    ("REQUEST_TYPE", "EXCEPTION_REQUEST", "Exception request"),
    ("PURCHASE_CATEGORY", "SAAS", "SaaS"),
    ("PURCHASE_CATEGORY", "HARDWARE", "Hardware"),
    ("PURCHASE_CATEGORY", "CONSULTING", "Consulting"),
    ("PURCHASE_CATEGORY", "MARKETING_SERVICE", "Marketing service"),
    ("PURCHASE_CATEGORY", "CLOUD_SERVICE", "Cloud service"),
    ("PURCHASE_CATEGORY", "DATA_PROVIDER", "Data provider"),
    ("PURCHASE_CATEGORY", "OTHER", "Other"),
    ("CURRENCY", "EUR", "EUR"),
    ("CURRENCY", "PLN", "PLN"),
    ("CURRENCY", "USD", "USD"),
    ("CURRENCY", "GBP", "GBP"),
    ("DATA_CLASSIFICATION", "NONE", "None"),
    ("DATA_CLASSIFICATION", "PUBLIC", "Public"),
    ("DATA_CLASSIFICATION", "INTERNAL", "Internal"),
    ("DATA_CLASSIFICATION", "CONFIDENTIAL", "Confidential"),
    ("DATA_CLASSIFICATION", "PERSONAL_DATA", "Personal data"),
    ("DATA_CLASSIFICATION", "SENSITIVE_PERSONAL_DATA", "Sensitive personal data"),
    ("URGENCY", "LOW", "Low"),
    ("URGENCY", "NORMAL", "Normal"),
    ("URGENCY", "HIGH", "High"),
    ("URGENCY", "EMERGENCY", "Emergency"),
    ("VENDOR_RISK", "LOW", "Low"),
    ("VENDOR_RISK", "MEDIUM", "Medium"),
    ("VENDOR_RISK", "HIGH", "High"),
    ("VENDOR_RISK", "UNKNOWN", "Unknown"),
    ("RULE_SEVERITY", "INFO", "Info"),
    ("RULE_SEVERITY", "WARNING", "Warning"),
    ("RULE_SEVERITY", "BLOCKER", "Blocker"),
    ("CONDITION_JOINER", "ALL", "All conditions"),
    ("CONDITION_JOINER", "ANY", "Any condition"),
    ("ATTACHMENT_TYPE", "DPA", "DPA"),
    ("ATTACHMENT_TYPE", "CONTRACT", "Contract"),
    ("ATTACHMENT_TYPE", "OFFER", "Offer"),
    ("ATTACHMENT_TYPE", "APPROVAL_MAIL", "Approval mail"),
    ("ATTACHMENT_TYPE", "SECURITY_QUESTIONNAIRE", "Security questionnaire"),
    ("ATTACHMENT_TYPE", "VENDOR_ASSESSMENT", "Vendor assessment"),
    ("ATTACHMENT_TYPE", "OTHER", "Other"),
    ("RULE_OPERATOR", "equals", "Equals"),
    ("RULE_OPERATOR", "not_equals", "Not equals"),
    ("RULE_OPERATOR", "greater_than", "Greater than"),
    ("RULE_OPERATOR", "greater_or_equal", "Greater or equal"),
    ("RULE_OPERATOR", "less_than", "Less than"),
    ("RULE_OPERATOR", "less_or_equal", "Less or equal"),
    ("RULE_OPERATOR", "contains", "Contains"),
    ("RULE_OPERATOR", "not_contains", "Not contains"),
    ("RULE_OPERATOR", "is_empty", "Is empty"),
    ("RULE_OPERATOR", "is_not_empty", "Is not empty"),
    ("RULE_OPERATOR", "in", "In"),
    ("RULE_OPERATOR", "not_in", "Not in"),
    ("RULE_EFFECT", "APPROVE", "Approve"),
    ("RULE_EFFECT", "REQUIRE_REVIEW", "Require review"),
    ("RULE_EFFECT", "REJECT", "Reject"),
    ("RULE_EFFECT", "REQUIRE_FIELD", "Require field"),
    ("RULE_EFFECT", "ADD_RISK_POINTS", "Add risk points"),
    ("RULE_EFFECT", "ADD_REASON_CODE", "Add reason code"),
]

SYSTEM_CONFIGURATION = [
    (
        "policy_import_enabled",
        {"enabled": True},
        "Controls whether policy owners and admins can import rule definitions.",
        False,
    ),
    (
        "audit_retention_days",
        {"days": 365},
        "Default audit retention window used by operational reporting.",
        False,
    ),
    (
        "default_currency",
        {"currency": "EUR"},
        "Default currency suggested by procurement request forms.",
        True,
    ),
]


def seed_defaults(apps, schema_editor):
    dictionary_entry = apps.get_model("system", "DomainDictionaryEntry")
    system_configuration = apps.get_model("system", "SystemConfiguration")

    for index, (dictionary, code, label) in enumerate(DICTIONARY_ENTRIES, start=1):
        dictionary_entry.objects.update_or_create(
            dictionary=dictionary,
            code=code,
            defaults={
                "label": label,
                "sort_order": index,
                "is_active": True,
            },
        )

    for key, value, description, is_public in SYSTEM_CONFIGURATION:
        system_configuration.objects.update_or_create(
            key=key,
            defaults={
                "value": value,
                "description": description,
                "is_public": is_public,
            },
        )


class Migration(migrations.Migration):
    dependencies = [
        ("system", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_defaults, migrations.RunPython.noop),
    ]
