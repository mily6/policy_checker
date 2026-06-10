from django.db import models


class Decision(models.TextChoices):
    APPROVED = "APPROVED", "Approved"
    REQUIRES_REVIEW = "REQUIRES_REVIEW", "Requires review"
    REJECTED = "REJECTED", "Rejected"
    MISSING_INFORMATION = "MISSING_INFORMATION", "Missing information"


class RequestStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    SUBMITTED = "SUBMITTED", "Submitted"
    AUTO_APPROVED = "AUTO_APPROVED", "Auto approved"
    NEEDS_INFORMATION = "NEEDS_INFORMATION", "Needs information"
    IN_REVIEW = "IN_REVIEW", "In review"
    APPROVED = "APPROVED", "Approved"
    REJECTED = "REJECTED", "Rejected"
    APPROVED_WITH_EXCEPTION = "APPROVED_WITH_EXCEPTION", "Approved with exception"
    CANCELLED = "CANCELLED", "Cancelled"


class RequestType(models.TextChoices):
    NEW_VENDOR = "NEW_VENDOR", "New vendor"
    NEW_SOFTWARE = "NEW_SOFTWARE", "New software"
    SOFTWARE_RENEWAL = "SOFTWARE_RENEWAL", "Software renewal"
    CONSULTING_SERVICE = "CONSULTING_SERVICE", "Consulting service"
    HARDWARE_PURCHASE = "HARDWARE_PURCHASE", "Hardware purchase"
    EXCEPTION_REQUEST = "EXCEPTION_REQUEST", "Exception request"


class PurchaseCategory(models.TextChoices):
    SAAS = "SAAS", "SaaS"
    HARDWARE = "HARDWARE", "Hardware"
    CONSULTING = "CONSULTING", "Consulting"
    MARKETING_SERVICE = "MARKETING_SERVICE", "Marketing service"
    CLOUD_SERVICE = "CLOUD_SERVICE", "Cloud service"
    DATA_PROVIDER = "DATA_PROVIDER", "Data provider"
    OTHER = "OTHER", "Other"


class Currency(models.TextChoices):
    EUR = "EUR", "EUR"
    PLN = "PLN", "PLN"
    USD = "USD", "USD"
    GBP = "GBP", "GBP"


class DataClassification(models.TextChoices):
    NONE = "NONE", "None"
    PUBLIC = "PUBLIC", "Public"
    INTERNAL = "INTERNAL", "Internal"
    CONFIDENTIAL = "CONFIDENTIAL", "Confidential"
    PERSONAL_DATA = "PERSONAL_DATA", "Personal data"
    SENSITIVE_PERSONAL_DATA = "SENSITIVE_PERSONAL_DATA", "Sensitive personal data"


class Urgency(models.TextChoices):
    LOW = "LOW", "Low"
    NORMAL = "NORMAL", "Normal"
    HIGH = "HIGH", "High"
    EMERGENCY = "EMERGENCY", "Emergency"


class VendorRisk(models.TextChoices):
    LOW = "LOW", "Low"
    MEDIUM = "MEDIUM", "Medium"
    HIGH = "HIGH", "High"
    UNKNOWN = "UNKNOWN", "Unknown"


class PolicyDomain(models.TextChoices):
    PROCUREMENT = "PROCUREMENT", "Procurement"
    VENDOR_RISK = "VENDOR_RISK", "Vendor risk"
    DATA_SECURITY = "DATA_SECURITY", "Data security"
    FINANCE = "FINANCE", "Finance"


class PolicyStatus(models.TextChoices):
    DRAFT = "DRAFT", "Draft"
    IN_REVIEW = "IN_REVIEW", "In review"
    PUBLISHED = "PUBLISHED", "Published"
    ARCHIVED = "ARCHIVED", "Archived"


class RuleSeverity(models.TextChoices):
    INFO = "INFO", "Info"
    WARNING = "WARNING", "Warning"
    BLOCKER = "BLOCKER", "Blocker"


class ConditionJoiner(models.TextChoices):
    ALL = "ALL", "All"
    ANY = "ANY", "Any"


class AttachmentType(models.TextChoices):
    DPA = "DPA", "DPA"
    CONTRACT = "CONTRACT", "Contract"
    OFFER = "OFFER", "Offer"
    APPROVAL_MAIL = "APPROVAL_MAIL", "Approval mail"
    SECURITY_QUESTIONNAIRE = "SECURITY_QUESTIONNAIRE", "Security questionnaire"
    VENDOR_ASSESSMENT = "VENDOR_ASSESSMENT", "Vendor assessment"
    OTHER = "OTHER", "Other"


class CommentVisibility(models.TextChoices):
    PUBLIC = "PUBLIC", "Public"
    INTERNAL = "INTERNAL", "Internal"
