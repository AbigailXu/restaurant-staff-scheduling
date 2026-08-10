from rest_framework import serializers

from .models import Shift, StaffMember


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

    def validate(self, attrs):
        # Fall back to the existing values so partial updates are checked
        # against the resulting shift, not just the fields that were sent.
        start_time = attrs.get("start_time", getattr(self.instance, "start_time", None))
        end_time = attrs.get("end_time", getattr(self.instance, "end_time", None))

        if start_time is not None and end_time is not None and end_time <= start_time:
            raise serializers.ValidationError(
                {
                    "end_time": [
                        "A shift must end after it starts. Shifts cannot run past midnight."
                    ]
                }
            )

        return attrs


class ShiftAssignmentSerializer(serializers.Serializer):
    """Validates assigning a staff member to a shift.

    Both rules live here rather than on the model because both need the shift
    and the candidate together, and both need to come back as field-level
    errors the UI can render against the staff picker.
    """

    staff_id = serializers.PrimaryKeyRelatedField(
        queryset=StaffMember.objects.all(),
        source="staff",
        error_messages={"does_not_exist": "No staff member with id {pk_value} exists."},
    )

    def __init__(self, *args, shift: Shift, **kwargs):
        super().__init__(*args, **kwargs)
        self.shift = shift

    def validate_staff_id(self, staff: StaffMember) -> StaffMember:
        if staff.role != self.shift.required_role:
            raise serializers.ValidationError(
                f"{staff.name} is a {staff.get_role_display().lower()}, but this shift needs a "
                f"{self.shift.get_required_role_display().lower()}."
            )

        if conflict := self._find_conflicting_shift(staff):
            raise serializers.ValidationError(
                f"{staff.name} is already working {conflict.start_time:%H:%M}–"
                f"{conflict.end_time:%H:%M} on {conflict.date}."
            )

        return staff

    def _find_conflicting_shift(self, staff: StaffMember) -> Shift | None:
        """The staff member's first shift that day overlapping the one being assigned.

        Excluding this shift matters for reassignment: without it, assigning a
        shift to the person already working it would collide with itself.
        """
        same_day_shifts = staff.shifts.filter(date=self.shift.date).exclude(pk=self.shift.pk)

        return next((other for other in same_day_shifts if self.shift.overlaps(other)), None)
