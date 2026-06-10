from rest_framework import serializers

from apps.system.models import DomainDictionaryEntry, SystemConfiguration
from apps.users.serializers import UserOptionSerializer


class HealthCheckSerializer(serializers.Serializer):
    status = serializers.CharField()
    service = serializers.CharField()
    version = serializers.CharField()


class DomainDictionaryEntrySerializer(serializers.ModelSerializer):
    class Meta:
        model = DomainDictionaryEntry
        fields = (
            "id",
            "dictionary",
            "code",
            "label",
            "description",
            "is_active",
            "sort_order",
            "created_at",
            "updated_at",
        )


class SystemConfigurationSerializer(serializers.ModelSerializer):
    updated_by = UserOptionSerializer(read_only=True)

    class Meta:
        model = SystemConfiguration
        fields = (
            "id",
            "key",
            "value",
            "description",
            "is_public",
            "updated_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("updated_by",)
