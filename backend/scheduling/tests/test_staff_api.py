import pytest
from django.urls import reverse

from scheduling.models import Role, StaffMember

from .factories import make_staff

pytestmark = pytest.mark.django_db

LIST_URL = reverse("staff-list")


def test_creates_a_staff_member(api_client):
    payload = {"name": "Casey Cook", "role": Role.COOK, "phone": "(306) 555-0142"}

    response = api_client.post(LIST_URL, payload, format="json")

    assert response.status_code == 201
    assert response.json()["name"] == "Casey Cook"

    created = StaffMember.objects.get(pk=response.json()["id"])
    assert created.role == Role.COOK


def test_lists_staff_alphabetically(api_client):
    make_staff(name="Zoe Zimmer")
    make_staff(name="Alex Adams")

    response = api_client.get(LIST_URL)

    assert response.status_code == 200
    assert [member["name"] for member in response.json()] == ["Alex Adams", "Zoe Zimmer"]


def test_filters_staff_by_role(api_client):
    make_staff(name="Sam Server", role=Role.SERVER)
    make_staff(name="Casey Cook", role=Role.COOK)

    response = api_client.get(LIST_URL, {"role": Role.COOK})

    assert response.status_code == 200
    assert [member["name"] for member in response.json()] == ["Casey Cook"]


def test_rejects_an_unknown_role_filter(api_client):
    """A typo in the query string is a client error, not an empty list."""
    response = api_client.get(LIST_URL, {"role": "dishwasher"})

    assert response.status_code == 400
    assert "role" in response.json()


@pytest.mark.parametrize(
    ("field", "payload"),
    [
        ("name", {"name": "", "role": Role.SERVER, "phone": "306-555-0142"}),
        ("name", {"name": "   ", "role": Role.SERVER, "phone": "306-555-0142"}),
        ("role", {"name": "Sam Server", "role": "dishwasher", "phone": "306-555-0142"}),
        ("phone", {"name": "Sam Server", "role": Role.SERVER, "phone": "not-a-number"}),
        ("phone", {"name": "Sam Server", "role": Role.SERVER, "phone": "12345"}),
    ],
)
def test_rejects_invalid_staff_with_a_field_level_error(api_client, field, payload):
    response = api_client.post(LIST_URL, payload, format="json")

    assert response.status_code == 400
    assert field in response.json()
    assert StaffMember.objects.count() == 0


def test_requires_all_fields(api_client):
    response = api_client.post(LIST_URL, {}, format="json")

    assert response.status_code == 400
    assert set(response.json()) == {"name", "role", "phone"}


@pytest.mark.parametrize("method", ["put", "patch"])
def test_does_not_allow_staff_updates(api_client, method):
    staff = make_staff()

    response = getattr(api_client, method)(
        reverse("staff-detail", args=[staff.pk]),
        {"name": "Changed"},
        format="json",
    )

    assert response.status_code == 405
