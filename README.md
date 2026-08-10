# restaurant-staff-scheduling

Restaurant staff scheduling system — a manager-facing tool for keeping a roster of staff and
building a shift schedule around them.

## Quick start

Prerequisite: [docker](https://docs.docker.com/desktop/setup/install/mac-install/)

```bash
git clone https://github.com/AbigailXu/restaurant-staff-scheduling.git
cd restaurant-staff-scheduling
docker compose up --build
```


Then open **http://localhost:5173**.

That brings up PostgreSQL, the API on `:8000`, and the UI on `:5173`, applies migrations, and loads
a demo schedule — six staff and eleven shifts across three days, some left open — so there is
something to look at immediately. Seeding only happens when the database is empty, so restarting
never discards your own edits.

The first run builds two images and takes a few minutes. Afterwards `docker compose up` is enough.

<img width="1430" height="747" alt="Screenshot 2026-08-10 at 4 01 20 AM" src="https://github.com/user-attachments/assets/36876544-6a83-4896-9e56-42da5d32e6b0" />

### A five-minute tour

The demo data is arranged so the interesting rules are reachable without setting anything up. Its
three days start on the day you first run the stack, so the dates you see will not match the ones
quoted here.

1. **Fill an open shift.** On **Schedule**, find a row marked *Open* and pick someone from the
   dropdown. Only staff holding that shift's role are listed — a cook is never offered for a server
   shift.
2. **Try to double-book.** Create a shift that overlaps one someone already works, then assign them
   to it. The API refuses and names the clash: *"Devi Patel is already working 11:00–17:00 on
   2026-08-10."*
3. **Try an overnight shift.** Create one from 9:00 PM to 1:00 AM. Rejected — shifts cannot cross
   midnight, which is a deliberate limitation described [below](#known-limitations-and-tradeoffs).
4. **Submit a bad staff member.** On **Staff**, add someone with a blank name and a phone of
   `12345`. Each message appears against the input it belongs to, straight from the API.
5. **Delete someone who is working.** Removing a staff member with shifts is refused with a `409`
   and an explanation, rather than quietly leaving shifts uncovered.

To poke at the API directly, see the [endpoint table](#api) below — or browse it in a browser at
<http://localhost:8000/api/>, where DRF renders it.

### Troubleshooting

| Symptom | Cause |
| --- | --- |
| Port 5173 or 8000 already in use | Something else is bound to it — stop it, or stop a previously running `docker compose` |
| UI says "Could not reach the server" | The backend container is not up; check `docker compose ps` |
| Edits to source do not appear | Restart the affected container; Vite's dependency cache can go stale after a dependency change |

## Stack

- **Backend** — Python, Django, Django REST Framework, PostgreSQL, running in Docker
- **Tests** — pytest + pytest-django
- **Frontend** — React, TypeScript, Vite, Tailwind CSS

Source is mounted into both containers, so editing a file reloads the running app.

## Running the tests

```bash
<<<<<<< HEAD
docker compose exec backend pytest    # 54 backend tests
docker compose exec frontend npm test # 23 frontend tests
=======
docker compose exec backend pytest   # 58 backend tests
cd frontend && npm test              # 29 frontend tests
>>>>>>> main
```

The backend's test database is created and torn down by pytest-django, so the stack must be running
first.

## Running the frontend outside Docker

Optional — the container above is the supported path. If you would rather run Vite on the host, it
needs Node 20.19 or newer:

```bash
cd frontend
nvm use        # reads .nvmrc → Node 22; skip if your default is already 20.19+
npm install
npm run dev
```

Stop the `frontend` container first, or the two will fight over port 5173.

The UI has two pages, `/schedule` and `/staff`, reachable from the nav bar. If the backend is not
up, the page loads but shows "Could not reach the server. Is the backend running?" rather than
failing silently.

See [frontend/README.md](frontend/README.md) for configuration and design notes.

## Useful commands

```bash
docker compose exec backend python manage.py seed_demo   # reset to the demo schedule
docker compose down                                      # stop
docker compose down -v                                   # stop and wipe the database
docker compose build frontend                            # after changing package.json
```

`docker compose build frontend` is needed after a dependency change because `node_modules` lives in
the image rather than the bind mount.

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
