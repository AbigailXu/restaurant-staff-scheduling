from django.db import models

from .validators import validate_phone_number


class Role(models.TextChoices):
    """The roles a staff member can hold and a shift can require.

    Shared by both models on purpose: a shift is assignable only to a staff
    member holding the role it requires.
    """

    SERVER = "server", "Server"
    COOK = "cook", "Cook"
    MANAGER = "manager", "Manager"


class StaffMember(models.Model):
    """A person who can be scheduled for shifts."""

    name = models.CharField(max_length=100)
    role = models.CharField(max_length=20, choices=Role.choices)
    phone = models.CharField(max_length=20, validators=[validate_phone_number])

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.get_role_display()})"


class Shift(models.Model):
    """A block of work on a given date, requiring a particular role.

    A shift can exist without an assignee — that is an open shift the manager
    has yet to fill.

    Times are stored as wall-clock times on a date rather than as timezone-aware
    datetimes: a 5pm shift is 5pm at the restaurant regardless of DST. The
    consequence is that a shift cannot cross midnight; see the README for that
    limitation.
    """

    date = models.DateField()
    start_time = models.TimeField()
    end_time = models.TimeField()
    required_role = models.CharField(max_length=20, choices=Role.choices)
    assigned_staff = models.ForeignKey(
        StaffMember,
        # Deleting someone who is still on the schedule should fail loudly
        # rather than quietly leaving shifts uncovered.
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="shifts",
    )

    class Meta:
        ordering = ["date", "start_time"]
        constraints = [
            # The serializer produces the user-facing error; this is the
            # backstop that keeps the invariant true no matter how a row is
            # written.
            models.CheckConstraint(
                condition=models.Q(end_time__gt=models.F("start_time")),
                name="shift_ends_after_it_starts",
            )
        ]

    def __str__(self) -> str:
        return f"{self.get_required_role_display()} on {self.date} ({self.start_time}–{self.end_time})"

    def overlaps(self, other: "Shift") -> bool:
        """Whether this shift and another cover any of the same time.

        Back-to-back shifts do not overlap: one ending exactly when the next
        starts is a normal handover, not a conflict.
        """
        if self.date != other.date:
            return False

        return self.start_time < other.end_time and other.start_time < self.end_time
