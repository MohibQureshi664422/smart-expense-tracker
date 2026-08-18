import base64
import json
import mimetypes
import os

from django.db import transaction
from django_filters.rest_framework import DjangoFilterBackend
from groq import Groq

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import Category, Expense, Receipt
from .serializers import (
    CategorySerializer,
    ExpenseSerializer,
    ReceiptSerializer,
    RegisterSerializer,
)


# ============================================================
# REGISTER
# ============================================================

class RegisterViewSet(viewsets.GenericViewSet):
    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer

    def create(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = serializer.save()

        return Response(
            {
                "message": "Account created successfully.",
                "user": {
                    "id": user.id,
                    "email": user.email,
                },
            },
            status=status.HTTP_201_CREATED,
        )


# ============================================================
# CATEGORY
# ============================================================

class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        SearchFilter,
        OrderingFilter,
    ]

    search_fields = ["name"]

    ordering_fields = [
        "name",
        "created_at",
    ]

    ordering = ["name"]

    def get_queryset(self):
        return Category.objects.all()

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()

        if category.expenses.exists():
            return Response(
                {
                    "error": (
                        "This category is being used by "
                        "existing expenses."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        category.delete()

        return Response(
            {
                "message": "Category deleted successfully."
            },
            status=status.HTTP_204_NO_CONTENT,
        )


# ============================================================
# EXPENSE
# ============================================================

class ExpenseViewSet(viewsets.ModelViewSet):
    serializer_class = ExpenseSerializer
    permission_classes = [IsAuthenticated]

    filter_backends = [
        DjangoFilterBackend,
        SearchFilter,
        OrderingFilter,
    ]

    filterset_fields = [
        "category",
        "date",
        "payment_method",
    ]

    search_fields = [
        "title",
        "description",
        "merchant",
        "category__name",
    ]

    ordering_fields = [
        "date",
        "amount",
        "created_at",
        "updated_at",
        "title",
    ]

    ordering = [
        "-date",
        "-created_at",
    ]

    def get_queryset(self):
        return (
            Expense.objects
            .filter(user=self.request.user)
            .select_related(
                "category",
                "user",
            )
            .prefetch_related("receipt")
        )

    def perform_create(self, serializer):
        serializer.save(
            user=self.request.user
        )

    def update(self, request, *args, **kwargs):
        expense = self.get_object()

        serializer = self.get_serializer(
            expense,
            data=request.data,
            partial=kwargs.get("partial", False),
        )

        serializer.is_valid(
            raise_exception=True
        )

        serializer.save()

        return Response(
            serializer.data
        )


# ============================================================
# RECEIPT
# ============================================================

class ReceiptViewSet(viewsets.ModelViewSet):
    serializer_class = ReceiptSerializer
    permission_classes = [IsAuthenticated]

    parser_classes = [
        MultiPartParser,
        FormParser,
    ]

    # --------------------------------------------------------
    # QUERYSET
    # --------------------------------------------------------

    def get_queryset(self):
        return (
            Receipt.objects
            .filter(
                expense__user=self.request.user
            )
            .select_related("expense")
        )

    # --------------------------------------------------------
    # UPLOAD RECEIPT
    # --------------------------------------------------------

    def create(self, request, *args, **kwargs):

        image = request.FILES.get("image")

        if not image:
            return Response(
                {
                    "error": "Receipt image is required."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        receipt = Receipt.objects.create(
            image=image
        )

        return Response(
            ReceiptSerializer(
                receipt,
                context={
                    "request": request
                },
            ).data,
            status=status.HTTP_201_CREATED,
        )

    # --------------------------------------------------------
    # AI PROCESS
    # --------------------------------------------------------

    @action(
        detail=True,
        methods=["post"],
        url_path="ai-process",
    )
    def ai_process(self, request, pk=None):

        # ----------------------------------------------------
        # Get receipt directly by ID
        # ----------------------------------------------------

        try:
            receipt = Receipt.objects.get(
                id=pk
            )
        except Receipt.DoesNotExist:
            return Response(
                {
                    "error": "Receipt not found."
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        if not receipt.image:
            return Response(
                {
                    "error": "Receipt image is missing."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # ----------------------------------------------------
        # GROQ API KEY
        # ----------------------------------------------------

        api_key = os.getenv(
            "GROQ_API_KEY"
        )

        if not api_key:
            return Response(
                {
                    "error": "GROQ_API_KEY is missing."
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        try:

            # =================================================
            # READ IMAGE
            # =================================================

            image_path = receipt.image.path

            with open(
                image_path,
                "rb"
            ) as image_file:

                image_base64 = base64.b64encode(
                    image_file.read()
                ).decode("utf-8")

            mime_type, _ = mimetypes.guess_type(
                image_path
            )

            mime_type = (
                mime_type
                or "image/jpeg"
            )

            image_url = (
                f"data:{mime_type};base64,"
                f"{image_base64}"
            )

            # =================================================
            # GROQ
            # =================================================

            client = Groq(
                api_key=api_key
            )

            response = client.chat.completions.create(
                model="qwen/qwen3.6-27b",
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "text",
                                "text": """
Analyze this receipt carefully.

Extract:

- merchant
- amount
- date
- category
- full_text

Return ONLY valid JSON.

Use exactly:

{
    "merchant": null,
    "amount": null,
    "date": null,
    "category": null,
    "full_text": ""
}

Rules:

1. amount must be the final total amount.
2. date must be YYYY-MM-DD.
3. category must be one of:

Food
Grocery
Transport
Shopping
Bills
Entertainment
Health
Education
Travel
Other

4. If information is not visible,
   return null.
5. Do not invent information.
6. full_text should contain useful
   text detected from the receipt.
""",
                            },
                            {
                                "type": "image_url",
                                "image_url": {
                                    "url": image_url
                                },
                            },
                        ],
                    }
                ],
                response_format={
                    "type": "json_object"
                },
                temperature=0,
                max_completion_tokens=1024,
            )

            # =================================================
            # PARSE RESPONSE
            # =================================================

            content = (
                response
                .choices[0]
                .message
                .content
            )

            ai_data = json.loads(
                content
            )

            merchant = ai_data.get(
                "merchant"
            )

            amount = ai_data.get(
                "amount"
            )

            date = ai_data.get(
                "date"
            )

            category_name = ai_data.get(
                "category"
            )

            full_text = (
                ai_data.get(
                    "full_text"
                )
                or ""
            )

            # =================================================
            # VALIDATION
            # =================================================

            if not amount:
                raise ValueError(
                    "AI could not detect the total amount."
                )

            if not date:
                raise ValueError(
                    "AI could not detect the receipt date."
                )

            # =================================================
            # DATABASE
            # =================================================

            with transaction.atomic():

                # ------------------------------------------------
                # CATEGORY
                # ------------------------------------------------

                category = None

                if category_name:

                    category, created = (
                        Category.objects.get_or_create(
                            name__iexact=category_name,
                            defaults={
                                "name": category_name.title()
                            },
                        )
                    )

                # ------------------------------------------------
                # EXPENSE TITLE
                # ------------------------------------------------

                title = (
                    merchant
                    if merchant
                    else "Receipt Expense"
                )

                # ------------------------------------------------
                # CREATE EXPENSE
                # ------------------------------------------------

                expense = Expense.objects.create(
                    user=request.user,
                    category=category,
                    title=title,
                    amount=amount,
                    date=date,
                    description=full_text,
                    merchant=merchant,
                )

                # ------------------------------------------------
                # UPDATE RECEIPT
                # ------------------------------------------------

                receipt.expense = expense

                receipt.extracted_merchant = (
                    merchant
                )

                receipt.extracted_amount = (
                    amount
                )

                receipt.extracted_date = (
                    date
                )

                receipt.extracted_category = (
                    category_name
                )

                receipt.extracted_text = (
                    full_text
                )

                receipt.ai_processed = True

                receipt.ai_error = None

                receipt.save(
                    update_fields=[
                        "expense",
                        "extracted_merchant",
                        "extracted_amount",
                        "extracted_date",
                        "extracted_category",
                        "extracted_text",
                        "ai_processed",
                        "ai_error",
                    ]
                )

            # =================================================
            # SUCCESS
            # =================================================

            return Response(
                {
                    "message": (
                        "Receipt analyzed and "
                        "expense created successfully."
                    ),
                    "ai_data": {
                        "merchant": merchant,
                        "amount": amount,
                        "date": date,
                        "category": category_name,
                        "full_text": full_text,
                    },
                    "receipt": ReceiptSerializer(
                        receipt,
                        context={
                            "request": request
                        },
                    ).data,
                    "expense": ExpenseSerializer(
                        expense,
                        context={
                            "request": request
                        },
                    ).data,
                },
                status=status.HTTP_200_OK,
            )

        except Exception as error:

            receipt.ai_processed = False

            receipt.ai_error = str(error)

            receipt.save(
                update_fields=[
                    "ai_processed",
                    "ai_error",
                ]
            )

            return Response(
                {
                    "error": "AI processing failed.",
                    "details": str(error),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )