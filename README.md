# restaurant-staff-scheduling

Restaurant staff scheduling system — a manager-facing tool for keeping a roster of staff and
building a shift schedule around them.

## Stack

- **Backend** — Python, Django, Django REST Framework, PostgreSQL, running in Docker
- **Tests** — pytest + pytest-django
- **Frontend** — React, TypeScript, Vite, Tailwind CSS *(not yet added)*

## Running the backend

Requires Docker.

```bash
docker compose up
```

This starts PostgreSQL, applies migrations, and serves the API at `http://localhost:8000`. Verify
with:

```bash
curl http://localhost:8000/api/health/
# {"status":"ok","database":"ok"}
```

## Running the tests

```bash
docker compose exec backend pytest
```

The test database is created and torn down by pytest-django, so the stack must be running first.

## API

| Method | Path                | Purpose                    |
| ------ | ------------------- | -------------------------- |
| GET    | `/api/health/`      | API and database liveness  |

More endpoints are added as the staff and shift features land.

## Configuration

The backend reads all environment-specific values from environment variables, set in
`docker-compose.yml` for local development: database connection (`POSTGRES_*`), `DJANGO_DEBUG`,
`DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, and `CORS_ALLOWED_ORIGINS`. The committed defaults are
development-only.
