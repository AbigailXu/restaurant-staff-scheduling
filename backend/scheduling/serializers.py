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
