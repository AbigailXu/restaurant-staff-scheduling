from django.db import connection
from rest_framework import viewsets
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import Role, StaffMember
from .serializers import StaffMemberSerializer


@api_view(["GET"])
def health(request):
    """Report whether the API is up and can reach the database.

    Exists so `docker compose up` can be verified end to end — a 200 here means
    both containers are wired together correctly.
    """
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        cursor.fetchone()

    return Response({"status": "ok", "database": "ok"})


class StaffMemberViewSet(viewsets.ModelViewSet):
    """CRUD for staff members, filterable by role.

    The `?role=` filter is what backs the assignment dropdown in the UI, which
    only offers staff eligible for the shift being assigned.
    """

    queryset = StaffMember.objects.all()
    serializer_class = StaffMemberSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        role = self.request.query_params.get("role")

        if role is not None:
            # An unrecognised role is a client mistake, not an empty result —
            # silently returning [] would hide a typo in the query string.
            if role not in Role.values:
                raise ValidationError(
                    {"role": [f"Select a valid role. {role!r} is not one of {Role.values}."]}
                )
            queryset = queryset.filter(role=role)

        return queryset
