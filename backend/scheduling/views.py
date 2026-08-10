from django.db import connection, transaction
from django.db.models import ProtectedError
from django.db.models.query import QuerySet
from django.shortcuts import get_object_or_404
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import Role, Shift, StaffMember
from .serializers import ShiftAssignmentSerializer, ShiftSerializer, StaffMemberSerializer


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


class StaffMemberViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Create, read, and remove staff members, filterable by role.

    The `?role=` filter is what backs the assignment dropdown in the UI, which
    only offers staff eligible for the shift being assigned.
    """

    queryset = StaffMember.objects.all()
    serializer_class = StaffMemberSerializer

    def get_queryset(self) -> QuerySet[StaffMember]:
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

    def get_queryset(self) -> QuerySet[Shift]:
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

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def assign(self, request, pk=None):
        """Assign a staff member to this shift.

        A distinct endpoint rather than a PATCH of assigned_staff: filling a
        shift is its own operation in the manager's head, and it gives the
        eligibility rules one obvious home. Assigning an already-filled shift
        replaces the assignee.
        """
        # Lock both sides of the assignment. The staff lock serializes competing
        # requests for the same person, so overlap validation and saving happen
        # as one operation rather than allowing both requests to pass the check.
        shift = get_object_or_404(
            self.get_queryset().select_for_update(of=("self",)),
            pk=pk,
        )
        self.check_object_permissions(request, shift)
        serializer = ShiftAssignmentSerializer(data=request.data, shift=shift)
        serializer.is_valid(raise_exception=True)

        shift.assigned_staff = serializer.validated_data["staff"]
        shift.save(update_fields=["assigned_staff"])

        return Response(ShiftSerializer(shift).data)

    @action(detail=True, methods=["post"])
    def unassign(self, request, pk=None):
        """Return this shift to the open pool.

        Idempotent — unassigning an already-open shift is not an error.
        """
        shift = self.get_object()
        shift.assigned_staff = None
        shift.save(update_fields=["assigned_staff"])

        return Response(ShiftSerializer(shift).data)


def _parse_bool(value: str) -> bool:
    normalised = value.strip().lower()

    if normalised in {"true", "1"}:
        return True
    if normalised in {"false", "0"}:
        return False

    raise ValidationError({"assigned": ["Must be 'true' or 'false'."]})
