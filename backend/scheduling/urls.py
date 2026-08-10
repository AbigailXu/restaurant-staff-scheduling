from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("staff", views.StaffMemberViewSet, basename="staff")
router.register("shifts", views.ShiftViewSet, basename="shift")

urlpatterns = [
    path("health/", views.health, name="health"),
    path("", include(router.urls)),
]
