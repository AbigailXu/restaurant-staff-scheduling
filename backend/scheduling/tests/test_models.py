import datetime

import pytest
from django.db import IntegrityError
from django.db.models import ProtectedError

from scheduling.models import Role, Shift

from .factories import SHIFT_DATE, make_shift, make_staff

pytestmark = pytest.mark.django_db


def test_database_rejects_a_shift_that_ends_before_it_starts():
    """The serializer owns the user-facing error; this is the backstop beneath it."""
    with pytest.raises(IntegrityError):
        Shift.objects.create(
            date=SHIFT_DATE,
            start_time="22:00",
            end_time="17:00",
            required_role=Role.SERVER,
        )


def test_staff_with_shifts_cannot_be_deleted():
    server = make_staff(role=Role.SERVER)
    make_shift(assigned_staff=server)

    with pytest.raises(ProtectedError):
        server.delete()


@pytest.mark.parametrize(
    ("other_start", "other_end", "expected"),
    [
        ("18:00", "23:00", True),  # partial overlap
        ("17:00", "22:00", True),  # identical
        ("18:00", "19:00", True),  # fully contained
        ("22:00", "23:00", False),  # back-to-back after
        ("14:00", "17:00", False),  # back-to-back before
        ("09:00", "12:00", False),  # disjoint
    ],
)
def test_overlap_detection(other_start, other_end, expected):
    shift = make_shift(start_time="17:00", end_time="22:00")
    other = make_shift(start_time=other_start, end_time=other_end)

    assert shift.overlaps(other) is expected
    assert other.overlaps(shift) is expected


def test_shifts_on_different_dates_never_overlap():
    shift = make_shift(date=SHIFT_DATE, start_time="17:00", end_time="22:00")
    other = make_shift(date=datetime.date(2026, 3, 15), start_time="17:00", end_time="22:00")

    assert shift.overlaps(other) is False
