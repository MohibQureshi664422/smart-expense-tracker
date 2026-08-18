from rest_framework import serializers

from .models import Category, Expense, Receipt, User


# ============================================================
# USER SERIALIZER
# ============================================================

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "email",
        ]
        read_only_fields = [
            "id",
        ]


# ============================================================
# REGISTER SERIALIZER
# ============================================================

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        min_length=8,
    )

    class Meta:
        model = User
        fields = [
            "email",
            "password",
        ]

    def validate_email(self, value):
        value = value.lower().strip()

        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError(
                "A user with this email already exists."
            )

        return value

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
        )


# ============================================================
# CATEGORY SERIALIZER
# ============================================================

class CategorySerializer(serializers.ModelSerializer):
    expense_count = serializers.IntegerField(
        source="expenses.count",
        read_only=True,
    )

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "expense_count",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "expense_count",
            "created_at",
        ]

    def validate_name(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Category name cannot be empty."
            )

        return value


# ============================================================
# RECEIPT SERIALIZER
# ============================================================

class ReceiptSerializer(serializers.ModelSerializer):

    # Expense is optional during receipt upload.
    # AI can process the receipt first and connect it later.
    expense = serializers.PrimaryKeyRelatedField(
        queryset=Expense.objects.all(),
        required=False,
        allow_null=True,
    )

    class Meta:
        model = Receipt

        fields = [
            "id",
            "expense",
            "image",
            "uploaded_at",
            "ai_processed",
            "ai_error",
            "extracted_merchant",
            "extracted_amount",
            "extracted_date",
            "extracted_category",
            "extracted_text",
        ]

        read_only_fields = [
            "id",
            "uploaded_at",
            "ai_processed",
            "ai_error",
            "extracted_merchant",
            "extracted_amount",
            "extracted_date",
            "extracted_category",
            "extracted_text",
        ]


# ============================================================
# EXPENSE SERIALIZER
# ============================================================

class ExpenseSerializer(serializers.ModelSerializer):

    category_name = serializers.CharField(
        source="category.name",
        read_only=True,
    )

    user_email = serializers.CharField(
        source="user.email",
        read_only=True,
    )

    receipt = ReceiptSerializer(
        read_only=True,
    )

    class Meta:
        model = Expense

        fields = [
            "id",
            "user",
            "user_email",
            "category",
            "category_name",
            "title",
            "amount",
            "date",
            "description",
            "merchant",
            "payment_method",
            "created_at",
            "updated_at",
            "receipt",
        ]

        read_only_fields = [
            "id",
            "user",
            "user_email",
            "category_name",
            "receipt",
            "created_at",
            "updated_at",
        ]

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Amount must be greater than zero."
            )

        return value

    def validate_title(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Expense title cannot be empty."
            )

        return value

    def validate_merchant(self, value):
        if value:
            return value.strip()

        return value

    def validate_description(self, value):
        if value:
            return value.strip()

        return value

    def validate(self, attrs):
        category = attrs.get("category")

        if category is not None:
            if not Category.objects.filter(
                id=category.id
            ).exists():
                raise serializers.ValidationError(
                    {
                        "category": "Selected category does not exist."
                    }
                )

        return attrs