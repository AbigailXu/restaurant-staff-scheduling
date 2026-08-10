"""Root URL configuration.

Everything the frontend talks to lives under /api/; the scheduling app owns
that namespace.
"""

from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("scheduling.urls")),
]
