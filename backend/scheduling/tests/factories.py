"""Small helpers for building test data.

Plain functions rather than a factory library — the models are simple enough
that the indirection would cost more than it saves.
"""

import datetime

from scheduling.models import Role, Shift, StaffMember

SHIFT_DATE = datetime.date(2026, 3, 14)


def make_staff(
    name: str = "Sam Server",
    role: str = Role.SERVER,
    phone: str = "306-555-0142",
) -> StaffMember:
    return StaffMember.objects.create(name=name, role=role, phone=phone)


def _time(value: str) -> datetime.time:
    """Parse "HH:MM" into a time.

    Times are parsed rather than passed through as strings so tests exercise
    the same types the database hands back — string comparison would silently
    pass where time comparison is what production code actually does.
    """
    return datetime.datetime.strptime(value, "%H:%M").time()


def make_shift(
    date: datetime.date = SHIFT_DATE,
    start_time: str = "17:00",
    end_time: str = "22:00",
    required_role: str = Role.SERVER,
    assigned_staff: StaffMember | None = None,
) -> Shift:
    return Shift.objects.create(
        date=date,
        start_time=_time(start_time),
        end_time=_time(end_time),
        required_role=required_role,
        assigned_staff=assigned_staff,
    )
