from django.contrib.auth import authenticate
from rest_framework import serializers

from apps.users.models import Role, RoleCode, User


class UserOptionSerializer(serializers.ModelSerializer):
    role_codes = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role_codes",
        )

    def get_role_codes(self, instance: User) -> list[str]:
        return list(instance.roles.order_by("code").values_list("code", flat=True))


class RoleSerializer(serializers.ModelSerializer):
    users_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Role
        fields = (
            "id",
            "code",
            "name",
            "description",
            "users_count",
            "created_at",
            "updated_at",
        )


class AdminUserSerializer(serializers.ModelSerializer):
    role_codes = serializers.ListField(
        child=serializers.ChoiceField(choices=RoleCode.choices),
        required=False,
    )
    password = serializers.CharField(
        allow_blank=True,
        required=False,
        trim_whitespace=False,
        write_only=True,
    )

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role_codes",
            "is_active",
            "is_staff",
            "is_superuser",
            "date_joined",
            "updated_at",
            "password",
        )
        read_only_fields = ("id", "is_superuser", "date_joined", "updated_at")

    def to_representation(self, instance: User) -> dict:
        payload = super().to_representation(instance)
        payload["role_codes"] = list(
            instance.roles.order_by("code").values_list("code", flat=True)
        )
        return payload

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError(
                {"password": "Password is required when creating a user."}
            )
        return attrs

    def create(self, validated_data):
        role_codes = validated_data.pop("role_codes", [])
        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        set_user_roles(user, role_codes)
        return user

    def update(self, instance: User, validated_data):
        role_codes = validated_data.pop("role_codes", None)
        password = validated_data.pop("password", "")
        for field, value in validated_data.items():
            setattr(instance, field, value)
        if password:
            instance.set_password(password)
        instance.save()
        if role_codes is not None:
            set_user_roles(instance, role_codes)
        return instance


def set_user_roles(user: User, role_codes: list[str]) -> None:
    roles = []
    for role_code in role_codes:
        role_choice = RoleCode(role_code)
        role, _created = Role.objects.get_or_create(
            code=role_code,
            defaults={"name": role_choice.label},
        )
        roles.append(role)

    user.roles.set(roles)


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField(trim_whitespace=False, write_only=True)

    def validate(self, attrs):
        user = authenticate(
            request=self.context.get("request"),
            username=attrs["username"],
            password=attrs["password"],
        )
        if user is None:
            raise serializers.ValidationError(
                {"detail": "Unable to log in with provided credentials."}
            )

        attrs["user"] = user
        return attrs


class LoginResponseSerializer(serializers.Serializer):
    user = UserOptionSerializer()
