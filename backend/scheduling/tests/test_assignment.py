import datetime

import pytest
from django.urls import reverse

from scheduling.models import Role

from .factories import SHIFT_DATE, make_shift, make_staff

pytestmark = pytest.mark.django_db


def assign_url(shift):
    return reverse("shift-assign", args=[shift.pk])


def unassign_url(shift):
    return reverse("shift-unassign", args=[shift.pk])


def test_assigns_a_staff_member_with_the_matching_role(api_client):
    server = make_staff(name="Sam Server", role=Role.SERVER)
    shift = make_shift(required_role=Role.SERVER)

    response = api_client.post(assign_url(shift), {"staff_id": server.pk}, format="json")

    assert response.status_code == 200
    assert response.json()["assigned_staff"]["name"] == "Sam Server"

    shift.refresh_from_db()
    assert shift.assigned_staff == server


def test_rejects_a_staff_member_whose_role_does_not_match(api_client):
    cook = make_staff(name="Casey Cook", role=Role.COOK)
    shift = make_shift(required_role=Role.SERVER)

    response = api_client.post(assign_url(shift), {"staff_id": cook.pk}, format="json")

    assert response.status_code == 400
    assert "staff_id" in response.json()
    assert "server" in response.json()["staff_id"][0]

    shift.refresh_from_db()
    assert shift.assigned_staff is None


def test_rejects_an_unknown_staff_member(api_client):
    shift = make_shift()

    response = api_client.post(assign_url(shift), {"staff_id": 9999}, format="json")

    assert response.status_code == 400
    assert "staff_id" in response.json()


def test_requires_a_staff_id(api_client):
    shift = make_shift()

    response = api_client.post(assign_url(shift), {}, format="json")

    assert response.status_code == 400
    assert "staff_id" in response.json()


def test_assigning_to_a_filled_shift_replaces_the_assignee(api_client):
    original = make_staff(name="Sam Server", role=Role.SERVER)
    replacement = make_staff(name="Robin Relief", role=Role.SERVER)
    shift = make_shift(required_role=Role.SERVER, assigned_staff=original)

    response = api_client.post(assign_url(shift), {"staff_id": replacement.pk}, format="json")

    assert response.status_code == 200
    shift.refresh_from_db()
    assert shift.assigned_staff == replacement


def test_reassigning_a_shift_to_its_current_holder_is_allowed(api_client):
    """The double-booking check must exclude the shift being assigned, or it collides with itself."""
    server = make_staff(role=Role.SERVER)
    shift = make_shift(required_role=Role.SERVER, assigned_staff=server)

    response = api_client.post(assign_url(shift), {"staff_id": server.pk}, format="json")

    assert response.status_code == 200


def test_unassigns_a_shift(api_client):
    server = make_staff(role=Role.SERVER)
    shift = make_shift(required_role=Role.SERVER, assigned_staff=server)

    response = api_client.post(unassign_url(shift), format="json")

    assert response.status_code == 200
    assert response.json()["assigned_staff"] is None

    shift.refresh_from_db()
    assert shift.assigned_staff is None


def test_unassigning_an_open_shift_is_not_an_error(api_client):
    shift = make_shift()

    response = api_client.post(unassign_url(shift), format="json")

    assert response.status_code == 200


class TestDoubleBooking:
    """A staff member cannot hold two shifts covering any of the same time."""

    @pytest.mark.parametrize(
        ("start_time", "end_time"),
        [
            ("18:00", "23:00"),  # partial overlap
            ("17:00", "22:00"),  # identical hours
            ("18:00", "19:00"),  # fully contained
        ],
    )
    def test_rejects_an_overlapping_shift(self, api_client, start_time, end_time):
        server = make_staff(name="Sam Server", role=Role.SERVER)
        make_shift(start_time="17:00", end_time="22:00", assigned_staff=server)
        clashing = make_shift(start_time=start_time, end_time=end_time)

        response = api_client.post(assign_url(clashing), {"staff_id": server.pk}, format="json")

        assert response.status_code == 400
        assert "already working" in response.json()["staff_id"][0]

        clashing.refresh_from_db()
        assert clashing.assigned_staff is None

    def test_allows_back_to_back_shifts(self, api_client):
        """One shift ending exactly when the next starts is a handover, not a conflict."""
        server = make_staff(role=Role.SERVER)
        make_shift(start_time="09:00", end_time="17:00", assigned_staff=server)
        later = make_shift(start_time="17:00", end_time="22:00")

        response = api_client.post(assign_url(later), {"staff_id": server.pk}, format="json")

        assert response.status_code == 200

    def test_allows_the_same_hours_on_a_different_date(self, api_client):
        server = make_staff(role=Role.SERVER)
        make_shift(date=SHIFT_DATE, assigned_staff=server)
        next_day = make_shift(date=datetime.date(2026, 3, 15))

        response = api_client.post(assign_url(next_day), {"staff_id": server.pk}, format="json")

        assert response.status_code == 200

    def test_ignores_shifts_held_by_other_staff(self, api_client):
        busy = make_staff(name="Sam Server", role=Role.SERVER)
        available = make_staff(name="Robin Relief", role=Role.SERVER)
        make_shift(assigned_staff=busy)
        shift = make_shift()

        response = api_client.post(assign_url(shift), {"staff_id": available.pk}, format="json")

        assert response.status_code == 200
