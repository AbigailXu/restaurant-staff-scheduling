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
