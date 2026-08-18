from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):

    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("Email is required.")

        email = self.normalize_email(email)

        user = self.model(
            email=email,
            **extra_fields,
        )

        user.set_password(password)
        user.save(using=self._db)

        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)

        if not extra_fields.get("is_staff"):
            raise ValueError(
                "Superuser must have is_staff=True."
            )

        if not extra_fields.get("is_superuser"):
            raise ValueError(
                "Superuser must have is_superuser=True."
            )

        return self.create_user(
            email=email,
            password=password,
            **extra_fields,
        )


class User(AbstractUser):

    username = None

    email = models.EmailField(
        unique=True
    )

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    def __str__(self):
        return self.email


class Category(models.Model):

    name = models.CharField(
        max_length=100
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Expense(models.Model):

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="expenses"
    )

    category = models.ForeignKey(
        Category,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="expenses"
    )

    title = models.CharField(
        max_length=255
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2
    )

    date = models.DateField()

    description = models.TextField(
        blank=True,
        null=True
    )

    merchant = models.CharField(
        max_length=255,
        blank=True,
        null=True
    )

    payment_method = models.CharField(
        max_length=50,
        blank=True,
        null=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        ordering = [
            "-date",
            "-created_at"
        ]

    def __str__(self):
        return f"{self.title} - {self.amount}"


class Receipt(models.Model):

    expense = models.OneToOneField(
        Expense,
        on_delete=models.CASCADE,
        related_name="receipt",
        null=True,
        blank=True
    )

    image = models.ImageField(
        upload_to="receipts/"
    )

    uploaded_at = models.DateTimeField(
        auto_now_add=True
    )

    ai_processed = models.BooleanField(
        default=False
    )

    ai_error = models.TextField(
        blank=True,
        null=True
    )

    extracted_merchant = models.CharField(
        max_length=255,
        blank=True,
        null=True
    )

    extracted_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        blank=True,
        null=True
    )

    extracted_date = models.DateField(
        blank=True,
        null=True
    )

    extracted_category = models.CharField(
        max_length=100,
        blank=True,
        null=True
    )

    extracted_text = models.TextField(
        blank=True,
        null=True
    )

    def __str__(self):
        return f"Receipt #{self.id}"