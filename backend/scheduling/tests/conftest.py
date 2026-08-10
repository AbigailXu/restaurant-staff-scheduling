import pytest
from rest_framework.test import APIClient


@pytest.fixture
def api_client() -> APIClient:
    """An unauthenticated API client — the API has no auth in scope."""
    return APIClient()
