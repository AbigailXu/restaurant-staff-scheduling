from typing import Any, cast

from rest_framework import serializers

from .models import Shift, StaffMember


def describe_eligibility_conflict(shift: Shift, staff: StaffMember) -> str | None:
    """Explain why `staff` cannot work `shift`, or return None if they can.

    Shared by assignment and by shift edits: changing a shift's required role or
    its hours can strand an existing assignee just as surely as a bad assignment
    can create one. Both callers need the same two rules applied to the same
    pair, so they live here rather than in either serializer.

    Messages name the specific conflict rather than restating the rule — the
    manager knows the rule and needs to know what tripped it.
    """
    if staff.role != shift.required_role:
        return (
            f"{staff.name} is a {staff.get_role_display().lower()}, but this shift needs a "
            f"{shift.get_required_role_display().lower()}."
        )

    # Excluding this shift matters for reassignment and for edits: without it, a
    # shift would collide with its own saved row.
    same_day_shifts = staff.shifts.filter(date=shift.date).exclude(pk=shift.pk)
    conflict = next((other for other in same_day_shifts if shift.overlaps(other)), None)

    if conflict is not None:
        return (
            f"{staff.name} is already working {conflict.start_time:%H:%M}–"
            f"{conflict.end_time:%H:%M} on {conflict.date}."
        )

    return None


class StaffMemberSerializer(serializers.ModelSerializer):
    class Meta:
        model = StaffMember
        fields = ["id", "name", "role", "phone"]


class ShiftSerializer(serializers.ModelSerializer):
    """Read/write representation of a shift.

    `assigned_staff` is read-only and nested: assignment is its own operation
    with its own rules, so it does not happen as a side effect of creating or
    editing a shift. Nesting the staff member saves the UI a second request to
    render who is working.
    """

    assigned_staff = StaffMemberSerializer(read_only=True)

    class Meta:
        model = Shift
        fields = ["id", "date", "start_time", "end_time", "required_role", "assigned_staff"]

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        shift = self._prospective_shift(attrs)

        if shift.end_time <= shift.start_time:
            raise serializers.ValidationError(
                {"end_time": ["A shift must end after it starts. Shifts cannot run past midnight."]}
            )

        # An edit can invalidate an assignment that was fine when it was made.
        # Refuse rather than silently unassigning: dropping someone off the
        # schedule as a side effect of a time change would be a nasty surprise.
        if self.instance is not None and self.instance.assigned_staff is not None:
            conflict = describe_eligibility_conflict(shift, self.instance.assigned_staff)
            if conflict is not None:
                raise serializers.ValidationError(
                    {
                        "non_field_errors": [
                            f"{conflict} Unassign them before making this change."
                        ]
                    }
                )

        return attrs

    def _prospective_shift(self, attrs: dict[str, Any]) -> Shift:
        """The shift as it would be after this request.

        Built so partial updates are validated against the resulting shift
        rather than only the fields that were sent.
        """

        instance = cast(Shift | None, self.instance)

        def resolve(field: str) -> Any:
            return attrs.get(field, getattr(instance, field, None))

        return Shift(
            pk=getattr(instance, "pk", None),
            date=resolve("date"),
            start_time=resolve("start_time"),
            end_time=resolve("end_time"),
            required_role=resolve("required_role"),
        )


class ShiftAssignmentSerializer(serializers.Serializer):
    """Validates assigning a staff member to a shift."""

    staff_id = serializers.PrimaryKeyRelatedField(
        queryset=StaffMember.objects.select_for_update(),
        source="staff",
        error_messages={"does_not_exist": "No staff member with id {pk_value} exists."},
    )

    def __init__(self, *args, shift: Shift, **kwargs):
        super().__init__(*args, **kwargs)
        self.shift = shift

    def validate_staff_id(self, staff: StaffMember) -> StaffMember:
        conflict = describe_eligibility_conflict(self.shift, staff)

        if conflict is not None:
            raise serializers.ValidationError(conflict)

        return staff
