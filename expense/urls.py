from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from .views import (
    CategoryViewSet,
    ExpenseViewSet,
    ReceiptViewSet,
    RegisterViewSet,
)


router = DefaultRouter()

router.register(
    "expenses",
    ExpenseViewSet,
    basename="expense",
)

router.register(
    "categories",
    CategoryViewSet,
    basename="category",
)

router.register(
    "receipts",
    ReceiptViewSet,
    basename="receipt",
)

router.register(
    "register",
    RegisterViewSet,
    basename="register",
)


urlpatterns = [
    path(
        "",
        include(router.urls),
    ),

    path(
        "login/",
        TokenObtainPairView.as_view(),
        name="token_obtain_pair",
    ),

    path(
        "token/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh",
    ),
]