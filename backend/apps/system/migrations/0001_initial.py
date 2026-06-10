import django.db.models.deletion
import uuid
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="DomainDictionaryEntry",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "dictionary",
                    models.CharField(
                        choices=[
                            ("POLICY_DOMAIN", "Policy domain"),
                            ("POLICY_STATUS", "Policy status"),
                            ("REQUEST_TYPE", "Request type"),
                            ("PURCHASE_CATEGORY", "Purchase category"),
                            ("CURRENCY", "Currency"),
                            ("DATA_CLASSIFICATION", "Data classification"),
                            ("URGENCY", "Urgency"),
                            ("VENDOR_RISK", "Vendor risk"),
                            ("RULE_SEVERITY", "Rule severity"),
                            ("CONDITION_JOINER", "Condition joiner"),
                            ("ATTACHMENT_TYPE", "Attachment type"),
                            ("RULE_OPERATOR", "Rule operator"),
                            ("RULE_EFFECT", "Rule effect"),
                        ],
                        db_index=True,
                        max_length=64,
                    ),
                ),
                ("code", models.CharField(max_length=80)),
                ("label", models.CharField(max_length=160)),
                ("description", models.TextField(blank=True)),
                ("is_active", models.BooleanField(db_index=True, default=True)),
                ("sort_order", models.PositiveIntegerField(default=100)),
            ],
            options={
                "ordering": ["dictionary", "sort_order", "code"],
            },
        ),
        migrations.CreateModel(
            name="SystemConfiguration",
            fields=[
                (
                    "id",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True, db_index=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("key", models.CharField(max_length=120, unique=True)),
                ("value", models.JSONField(blank=True, default=dict)),
                ("description", models.TextField(blank=True)),
                ("is_public", models.BooleanField(default=False)),
                (
                    "updated_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="updated_system_configurations",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["key"],
            },
        ),
        migrations.AddConstraint(
            model_name="domaindictionaryentry",
            constraint=models.UniqueConstraint(
                fields=("dictionary", "code"),
                name="unique_domain_dictionary_entry",
            ),
        ),
    ]
