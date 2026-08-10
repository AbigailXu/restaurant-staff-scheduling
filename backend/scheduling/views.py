from django.db import connection
from django.db.models import ProtectedError
from rest_framework import status, viewsets
from rest_framework.decorators import api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import Role, Shift, StaffMember
from .serializers import ShiftSerializer, StaffMemberSerializer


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


def parse_role(value: str) -> str:
    """Validate a role from the query string.

    An unrecognised role is a client mistake, not an empty result — silently
    returning [] would hide a typo in the query string.
    """
    if value not in Role.values:
        raise ValidationError(
            {"role": [f"Select a valid role. {value!r} is not one of {Role.values}."]}
        )
    return value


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
            queryset = queryset.filter(role=parse_role(role))

        return queryset

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            # The FK is PROTECTed, so this is the schedule refusing to lose
            # coverage silently. 409 rather than 400: the request was valid,
            # the current state is what makes it impossible.
            return Response(
                {
                    "detail": (
                        "This staff member is assigned to shifts. Unassign them before "
                        "removing them."
                    )
                },
                status=status.HTTP_409_CONFLICT,
            )


class ShiftViewSet(viewsets.ModelViewSet):
    """CRUD for shifts, filterable by date, required role, and assignment state."""

    queryset = Shift.objects.select_related("assigned_staff")
    serializer_class = ShiftSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        params = self.request.query_params

        date = params.get("date")
        if date is not None:
            queryset = queryset.filter(date=date)

        role = params.get("role")
        if role is not None:
            queryset = queryset.filter(required_role=parse_role(role))

        assigned = params.get("assigned")
        if assigned is not None:
            queryset = queryset.filter(assigned_staff__isnull=not _parse_bool(assigned))

        return queryset


def _parse_bool(value: str) -> bool:
    normalised = value.strip().lower()

    if normalised in {"true", "1"}:
        return True
    if normalised in {"false", "0"}:
        return False

    raise ValidationError({"assigned": ["Must be 'true' or 'false'."]})
