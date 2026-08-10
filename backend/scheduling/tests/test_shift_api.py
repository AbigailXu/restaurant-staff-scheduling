import datetime

import pytest
from django.urls import reverse

from scheduling.models import Role, Shift

from .factories import SHIFT_DATE, make_shift, make_staff

pytestmark = pytest.mark.django_db

LIST_URL = reverse("shift-list")


def test_creates_an_unassigned_shift(api_client):
    payload = {
        "date": "2026-03-14",
        "start_time": "17:00",
        "end_time": "22:00",
        "required_role": Role.SERVER,
    }

    response = api_client.post(LIST_URL, payload, format="json")

    assert response.status_code == 201
    # A new shift is an open shift; filling it is a separate action.
    assert response.json()["assigned_staff"] is None
    assert Shift.objects.count() == 1


def test_ignores_an_attempt_to_assign_during_creation(api_client):
    """Assignment has its own endpoint and its own rules — it cannot sneak in here."""
    cook = make_staff(role=Role.COOK)

    response = api_client.post(
        LIST_URL,
        {
            "date": "2026-03-14",
            "start_time": "17:00",
            "end_time": "22:00",
            "required_role": Role.SERVER,
            "assigned_staff": cook.pk,
        },
        format="json",
    )

    assert response.status_code == 201
    assert response.json()["assigned_staff"] is None


def test_lists_shifts_in_chronological_order(api_client):
    make_shift(date=datetime.date(2026, 3, 15), start_time="09:00", end_time="17:00")
    make_shift(date=SHIFT_DATE, start_time="17:00", end_time="22:00")
    make_shift(date=SHIFT_DATE, start_time="09:00", end_time="16:00")

    response = api_client.get(LIST_URL)

    assert response.status_code == 200
    assert [(s["date"], s["start_time"]) for s in response.json()] == [
        ("2026-03-14", "09:00:00"),
        ("2026-03-14", "17:00:00"),
        ("2026-03-15", "09:00:00"),
    ]


def test_nests_the_assigned_staff_member(api_client):
    server = make_staff(name="Sam Server", role=Role.SERVER)
    make_shift(assigned_staff=server)

    response = api_client.get(LIST_URL)

    assert response.json()[0]["assigned_staff"]["name"] == "Sam Server"


@pytest.mark.parametrize(
    ("params", "expected_count"),
    [
        ({"date": "2026-03-14"}, 2),
        ({"date": "2026-03-15"}, 1),
        ({"role": Role.COOK}, 1),
        ({"assigned": "true"}, 1),
        ({"assigned": "false"}, 2),
    ],
)
def test_filters_shifts(api_client, params, expected_count):
    server = make_staff(role=Role.SERVER)
    make_shift(date=SHIFT_DATE, required_role=Role.SERVER, assigned_staff=server)
    make_shift(date=SHIFT_DATE, start_time="09:00", end_time="16:00", required_role=Role.COOK)
    make_shift(date=datetime.date(2026, 3, 15), required_role=Role.SERVER)

    response = api_client.get(LIST_URL, params)

    assert response.status_code == 200
    assert len(response.json()) == expected_count


@pytest.mark.parametrize("params", [{"role": "dishwasher"}, {"assigned": "maybe"}])
def test_rejects_unparseable_filters(api_client, params):
    response = api_client.get(LIST_URL, params)

    assert response.status_code == 400


@pytest.mark.parametrize(
    ("start_time", "end_time"),
    [
        ("22:00", "17:00"),  # inverted
        ("17:00", "17:00"),  # zero length
        ("21:00", "01:00"),  # crosses midnight — unsupported by design
    ],
)
def test_rejects_shifts_that_do_not_end_after_they_start(api_client, start_time, end_time):
    response = api_client.post(
        LIST_URL,
        {
            "date": "2026-03-14",
            "start_time": start_time,
            "end_time": end_time,
            "required_role": Role.SERVER,
        },
        format="json",
    )

    assert response.status_code == 400
    assert "end_time" in response.json()
    assert Shift.objects.count() == 0


def test_rejects_a_partial_update_that_would_invert_the_times(api_client):
    """Partial updates are validated against the resulting shift, not just the sent fields."""
    shift = make_shift(start_time="17:00", end_time="22:00")

    response = api_client.patch(
        reverse("shift-detail", args=[shift.pk]), {"end_time": "16:00"}, format="json"
    )

    assert response.status_code == 400
    assert "end_time" in response.json()


class TestDeletingAShift:
    """Cancelling a shift is deliberate, so it is allowed even when filled.

    This is the opposite of deleting staff, which is refused while they hold
    shifts: removing a person leaves the schedule with silent holes, whereas
    removing a shift is the manager saying that shift is not happening.
    """

    def test_deletes_an_open_shift(self, api_client):
        shift = make_shift()

        response = api_client.delete(reverse("shift-detail", args=[shift.pk]))

        assert response.status_code == 204
        assert Shift.objects.count() == 0

    def test_deletes_a_filled_shift_without_removing_the_staff_member(self, api_client):
        server = make_staff(role=Role.SERVER)
        shift = make_shift(required_role=Role.SERVER, assigned_staff=server)

        response = api_client.delete(reverse("shift-detail", args=[shift.pk]))

        assert response.status_code == 204
        assert Shift.objects.count() == 0
        # The staff member outlives the shift they were working.
        server.refresh_from_db()
        assert server.pk is not None

    def test_frees_the_assignee_to_work_that_time_again(self, api_client):
        """Deleting a shift must release its hold on the double-booking check."""
        server = make_staff(role=Role.SERVER)
        booked = make_shift(start_time="17:00", end_time="22:00", assigned_staff=server)
        replacement = make_shift(start_time="17:00", end_time="22:00")

        api_client.delete(reverse("shift-detail", args=[booked.pk]))
        response = api_client.post(
            reverse("shift-assign", args=[replacement.pk]), {"staff_id": server.pk}, format="json"
        )

        assert response.status_code == 200

    def test_returns_404_for_a_shift_that_does_not_exist(self, api_client):
        response = api_client.delete(reverse("shift-detail", args=[9999]))

        assert response.status_code == 404


class TestEditingAnAssignedShift:
    """An edit can invalidate an assignment that was valid when it was made."""

    def test_rejects_a_role_change_that_strands_the_assignee(self, api_client):
        server = make_staff(name="Sam Server", role=Role.SERVER)
        shift = make_shift(required_role=Role.SERVER, assigned_staff=server)

        response = api_client.patch(
            reverse("shift-detail", args=[shift.pk]), {"required_role": Role.COOK}, format="json"
        )

        assert response.status_code == 400
        assert "Unassign them" in response.json()["non_field_errors"][0]

        shift.refresh_from_db()
        assert shift.required_role == Role.SERVER

    def test_rejects_a_time_change_that_double_books_the_assignee(self, api_client):
        server = make_staff(name="Sam Server", role=Role.SERVER)
        make_shift(start_time="09:00", end_time="15:00", assigned_staff=server)
        shift = make_shift(start_time="17:00", end_time="22:00", assigned_staff=server)

        response = api_client.patch(
            reverse("shift-detail", args=[shift.pk]), {"start_time": "14:00"}, format="json"
        )

        assert response.status_code == 400
        assert "already working" in response.json()["non_field_errors"][0]

    def test_allows_an_edit_that_keeps_the_assignee_eligible(self, api_client):
        server = make_staff(role=Role.SERVER)
        shift = make_shift(start_time="17:00", end_time="22:00", assigned_staff=server)

        response = api_client.patch(
            reverse("shift-detail", args=[shift.pk]), {"end_time": "23:00"}, format="json"
        )

        assert response.status_code == 200

    def test_allows_the_same_edit_on_an_open_shift(self, api_client):
        shift = make_shift(required_role=Role.SERVER)

        response = api_client.patch(
            reverse("shift-detail", args=[shift.pk]), {"required_role": Role.COOK}, format="json"
        )

        assert response.status_code == 200


def test_rejects_a_missing_required_field(api_client):
    response = api_client.post(LIST_URL, {"date": "2026-03-14"}, format="json")

    assert response.status_code == 400
    assert set(response.json()) == {"start_time", "end_time", "required_role"}
