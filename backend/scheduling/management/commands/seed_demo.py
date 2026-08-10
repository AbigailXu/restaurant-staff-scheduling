"""Populate the database with a small, realistic schedule.

Exists so the UI has something to show on first run without hand-entering a
roster. Not used by tests, which build their own data.
"""

import datetime

from django.core.management.base import BaseCommand
from django.db import transaction

from scheduling.models import Role, Shift, StaffMember

STAFF = [
    ("Alex Adams", Role.MANAGER, "(306) 555-0101"),
    ("Bao Nguyen", Role.COOK, "(306) 555-0102"),
    ("Casey Cook", Role.COOK, "(306) 555-0103"),
    ("Devi Patel", Role.SERVER, "(306) 555-0104"),
    ("Sam Server", Role.SERVER, "(306) 555-0105"),
    ("Robin Relief", Role.SERVER, "(306) 555-0106"),
]

# (day offset from today, start, end, role, index into STAFF or None for open)
SHIFTS = [
    (0, "09:00", "17:00", Role.MANAGER, 0),
    (0, "10:00", "16:00", Role.COOK, 1),
    (0, "16:00", "22:00", Role.COOK, 2),
    (0, "11:00", "17:00", Role.SERVER, 3),
    (0, "17:00", "23:00", Role.SERVER, 4),
    (1, "09:00", "17:00", Role.MANAGER, 0),
    (1, "10:00", "16:00", Role.COOK, 2),
    (1, "17:00", "23:00", Role.SERVER, 5),
    (1, "11:00", "17:00", Role.SERVER, None),
    (2, "16:00", "22:00", Role.COOK, None),
    (2, "17:00", "23:00", Role.SERVER, None),
]


class Command(BaseCommand):
    help = "Replace all staff and shifts with a small demo schedule."

    def add_arguments(self, parser):
        parser.add_argument(
            "--if-empty",
            action="store_true",
            help=(
                "Do nothing if any staff or shifts already exist. Used on container "
                "startup so a clean clone comes up with data, without wiping the "
                "user's own edits on every restart."
            ),
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if options["if_empty"] and (StaffMember.objects.exists() or Shift.objects.exists()):
            self.stdout.write("Data already present — leaving it alone.")
            return

        # Shifts first: the staff FK is PROTECTed.
        Shift.objects.all().delete()
        StaffMember.objects.all().delete()

        staff = [
            StaffMember.objects.create(name=name, role=role, phone=phone)
            for name, role, phone in STAFF
        ]

        today = datetime.date.today()
        for day_offset, start, end, role, staff_index in SHIFTS:
            Shift.objects.create(
                date=today + datetime.timedelta(days=day_offset),
                start_time=datetime.datetime.strptime(start, "%H:%M").time(),
                end_time=datetime.datetime.strptime(end, "%H:%M").time(),
                required_role=role,
                assigned_staff=staff[staff_index] if staff_index is not None else None,
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {len(staff)} staff members and {len(SHIFTS)} shifts "
                f"starting {today}."
            )
        )
