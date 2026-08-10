# restaurant-staff-scheduling

Restaurant staff scheduling system — a manager-facing tool for keeping a roster of staff and
building a shift schedule around them.

## Stack

- **Backend** — Python, Django, Django REST Framework, PostgreSQL, running in Docker
- **Tests** — pytest + pytest-django
- **Frontend** — React, TypeScript, Vite, Tailwind CSS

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

Optionally load a small demo schedule — six staff and eleven shifts across three days, some left
open:

```bash
docker compose exec backend python manage.py seed_demo
```

## Running the frontend

Requires Node 20.19 or newer. In a second terminal, with the backend still running:

```bash
cd frontend
nvm use        # reads .nvmrc → Node 22; skip if your default is already 20.19+
npm install    # first run only
npm run dev
```

The UI is served at **http://localhost:5173** and expects the backend at `http://localhost:8000`.
It has two pages, `/schedule` and `/staff`, reachable from the nav bar.

If the backend is not up, the page loads but shows "Could not reach the server. Is the backend
running?" rather than failing silently.

See [frontend/README.md](frontend/README.md) for configuration and design notes.

## Running the tests

```bash
docker compose exec backend pytest   # 58 backend tests
cd frontend && npm test              # 29 frontend tests
```

The backend's test database is created and torn down by pytest-django, so the stack must be running
first.

## API

| Method | Path                          | Purpose                                                  |
| ------ | ----------------------------- | -------------------------------------------------------- |
| GET    | `/api/health/`                | API and database liveness                                 |
| GET    | `/api/staff/`                 | List staff, alphabetically; `?role=` to filter            |
| POST   | `/api/staff/`                 | Add a staff member                                        |
| GET    | `/api/staff/{id}/`            | Retrieve a staff member                                   |
| DELETE | `/api/staff/{id}/`            | Remove a staff member (409 if they still hold shifts)     |
| GET    | `/api/shifts/`                | List shifts; `?date=`, `?role=`, `?assigned=true\|false`  |
| POST   | `/api/shifts/`                | Create a shift (always open — assignment is separate)     |
| PATCH  | `/api/shifts/{id}/`           | Edit a shift                                              |
| DELETE | `/api/shifts/{id}/`           | Cancel a shift, filled or not                             |
| POST   | `/api/shifts/{id}/assign/`    | Assign a staff member — body `{"staff_id": 1}`            |
| POST   | `/api/shifts/{id}/unassign/`  | Return the shift to the open pool                         |

Validation failures return `400` with per-field messages, so the UI can show them next to the
offending input:

```json
{ "staff_id": ["Casey Cook is a cook, but this shift needs a server."] }
```

## Approach

**Assignment is its own operation, not a field edit.** Creating a shift always produces an *open*
shift; `assigned_staff` is read-only on the shift serializer and only changes through
`assign/` and `unassign/`. Filling a shift is a distinct action in the manager's head, and keeping
it separate gives the eligibility rules one obvious home instead of scattering them through
`PATCH` handling.

**Two eligibility rules**, both enforced at the API and both surfaced as field-level errors:

- *Role must match.* A cook cannot be assigned to a server shift. The UI reinforces this by only
  offering eligible staff in the picker, so this error should be unreachable in normal use — it is
  the backstop, and it is tested as one.
- *No double-booking.* Nobody can hold two shifts covering the same time on a date. Back-to-back
  shifts are fine: one ending exactly when the next starts is a handover, not a conflict. The check
  excludes the shift being assigned, otherwise reassigning a shift to the person already working it
  would collide with itself.

Error messages name the specific conflict rather than restating the rule — the manager knows the
rule, and needs to know what tripped it.

**Validation placement.** User-facing validation lives in DRF serializers, which produce the
per-field errors the UI renders inline. The one invariant that also has a database `CheckConstraint`
is shift time ordering, so it holds however a row gets written. The role and double-booking rules
are cross-row, so they are serializer-only.

**Times are wall-clock, not timezone-aware.** A shift is stored as a date plus two `TimeField`s
because a 5pm shift is 5pm at the restaurant regardless of DST. Modelling these as timezone-aware
datetimes would be more general and, for this domain, mostly a source of off-by-one-hour bugs.

**Deleting staff is protected; deleting a shift is not.** The shift FK uses `on_delete=PROTECT`, so
removing someone still on the schedule returns `409` rather than silently leaving shifts uncovered.
Deleting a *shift* is allowed even when filled — that is the manager saying the shift is not
happening, which is a normal thing to do, and it leaves no hole behind. The UI asks for confirmation
and names the assignee who would stop being scheduled.

## Assumptions

- One staff member per shift. Assignment is a nullable FK on `Shift` rather than a join table; a
  join table would buy multi-staff shifts and assignment history, neither of which is in scope.
- A staff member has exactly one role. Real staff often cross-train, which would make this a
  many-to-many and would soften the role-match rule into a preference.
- Roles are a fixed set (server, cook, manager) rather than manager-editable data.
- No authentication — the API is open and the manager is implicit.

## Known limitations and tradeoffs

- **Overnight shifts are not supported.** `end_time` must be strictly after `start_time`, so a
  9pm–1am closing shift cannot be entered. Real restaurants close after midnight, so this is the
  first thing I would fix: either store `start`/`end` as datetimes, or keep the date anchor and
  allow `end < start` to mean "next day", which then has to be threaded through the overlap check.
- **The role-match rule has no override.** When someone calls in sick, a manager may genuinely want
  a cook covering a server shift. A "cover shift" escape hatch — allowed, but flagged in the UI —
  would be the realistic next iteration. Rejecting outright is the stricter, simpler starting point.
- **No pagination.** Fine at one restaurant's scale; the list endpoints would need it before this
  saw a real roster over a long date range.
- **Editing an assigned shift refuses rather than resolves.** If a time or role change would strand
  the assignee, the edit is rejected and the manager must unassign first. Silently unassigning
  someone as a side effect of a time change seemed the worse surprise, but a UI that offered to do
  it in one step would be friendlier than an error.
- **Deleting a shift cannot be undone.** The UI asks for confirmation and names the assignee, but
  there is no restore. A soft delete, or an undo window, would be the safer design.
