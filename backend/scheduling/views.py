from django.db import connection
from rest_framework.decorators import api_view
from rest_framework.response import Response


@api_view(["GET"])
def health(request):
    """Report whether the API is up and can reach the database.

    Exists so `docker compose up` can be verified end to end — a 200 here means
    both containers are wired together correctly.
    """
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")
        cursor.fetchone()

    return Response({"status": "ok", "database": "ok"})
