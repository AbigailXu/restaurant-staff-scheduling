"""Small helpers for building test data.

Plain functions rather than a factory library — the models are simple enough
that the indirection would cost more than it saves.
"""

from scheduling.models import Role, StaffMember


def make_staff(name: str = "Sam Server", role: str = Role.SERVER, phone: str = "306-555-0142"):
    return StaffMember.objects.create(name=name, role=role, phone=phone)
