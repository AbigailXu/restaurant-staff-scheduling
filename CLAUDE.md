# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Product

A restaurant staff scheduling system. The user is a restaurant manager who needs to keep a roster of staff and build a shift schedule around them.

Core domain, in order of dependency:

- **Staff member** — name, role, and contact info (phone number). Role is a fixed set: server, cook, manager.
- **Shift** — day, start time, end time, and the role required to work it.
- **Assignment** — a shift is assigned to a staff member. A shift may exist unassigned (open shift); assignment is a separate action from creation.

**Role mismatch is rejected.** A shift's required role and a staff member's role use the same vocabulary, and a staff member may only be assigned to a shift matching their own role — assigning a cook to a server shift is invalid.

This is enforced in two places, and both are required:

- **API** — rejects the assignment with a field-level validation error. This is the source of truth and must hold regardless of what the client sends.
- **UI** — the staff picker on the assign flow only lists staff whose role matches the shift's required role, so a manager cannot construct the invalid state in the first place.

The filtered dropdown means the API error should be unreachable through normal use; it exists as a backstop, not as a path the UI is expected to hit. Test it at the API level anyway.

**Double-booking is rejected.** A staff member cannot hold two shifts that overlap in time on the same date. Back-to-back shifts — one ending exactly when the next starts — are fine. Reassigning a shift must not collide with itself.

**Deleting a shift is allowed even when filled**, unlike deleting staff, which is refused while they hold shifts. Removing a person leaves the schedule with silent holes; removing a shift is the manager saying it is not happening. The UI confirms first and names the assignee.

**Overnight shifts are unsupported.** A shift's end time must be strictly after its start time, so a shift cannot cross midnight. This is a deliberate simplification, not an oversight: it keeps the day/start/end model the UI is built around intact. Real closing shifts do run past midnight, so it belongs in the README as a known limitation.

The UI is responsive (must work at mobile and desktop widths) and split across two routes reached from a nav bar: `/schedule` (list shifts grouped by day, create a shift, assign or unassign one) and `/staff` (list staff, add one, remove one). Anything else redirects to `/schedule`.

## Stack

**Backend** — Python, Django (Django REST Framework for the API), PostgreSQL. Tests with pytest + pytest-django. Backend and database run in Docker and must come up with a single `docker compose up`.

**Frontend** — React + TypeScript, built with Vite, styled with Tailwind CSS. Must start with an install + dev-server command; no manual setup steps beyond that.

The frontend talks to the backend over a REST API; the API base URL is configuration, not a hardcoded string.

## Commands

`docker compose up` runs the whole system — db, API on :8000, UI on :5173 — and seeds a demo
schedule when the database is empty. Everything else goes through the containers; dependencies live
in the images, not on the host, so `pytest`, `manage.py`, and `npm` will not work from a bare shell
in `backend/` or `frontend/`.

```bash
docker compose up                                     # whole stack
docker compose exec backend pytest                    # full suite (stack must be running)
docker compose exec backend pytest -k double_booking  # single test or pattern
docker compose exec backend python manage.py makemigrations scheduling
docker compose exec backend python manage.py seed_demo
docker compose exec frontend npm test                 # vitest
docker compose exec frontend npm test AssignControl   # single file or pattern
docker compose exec frontend npm run lint             # eslint
docker compose exec frontend npm run build            # typecheck + build
docker compose build frontend                         # after changing package.json
```

`node_modules` lives in the image, not the bind mount, so a dependency change needs a rebuild of the
frontend image — editing source does not.

Running Vite on the host instead needs Node 20.19+ (`.nvmrc` pins 22; run `nvm use`) and the
`frontend` container stopped so they do not both claim :5173. Vite is held at 7 and jsdom at 26
because their next majors require Node 22.12+ — don't bump them without checking that.

## Layout

Two independent projects in one repo — `backend/` and `frontend/` — each with its own dependency manifest and tooling. Do not introduce a shared root-level build system or package manager that spans both.

## Conventions

- **Validation lives in the backend and is mirrored, not replaced, in the UI.** Client-side checks are for fast feedback; the API is the source of truth and must reject bad input on its own. Return field-level errors the frontend can render next to the offending input, and surface API errors in the UI rather than swallowing them.
- **Time and dates**: store and transmit unambiguously; be explicit about timezone handling rather than leaving it to defaults. Shifts that end before they start, or zero-length shifts, are invalid input.
- **Typing**: TypeScript with `strict` on, and no `any` to get past a type error. Types describing API payloads should live in one place and be shared across components, not redeclared per file.
- **Tests**: pytest for the backend, covering both the happy path and the validation/error paths for each endpoint — the error cases are as much the deliverable as the successes. Test behaviour through the API where practical rather than asserting on internals.
- **Comments and docstrings** explain *why* a decision was made — a validation rule, a modelling tradeoff. Do not narrate what the code plainly does.
- **Commits**: small and scoped, with messages that describe the change and its reasoning. Commit history is part of what this repo communicates.
- Record assumptions and known tradeoffs in `README.md` as you make them, rather than reconstructing them at the end. `README.md` also owns setup instructions for both halves of the stack.

## Scope

Deliberately out of scope: authentication, multi-location or multi-tenant support, recurring shift templates, real-time updates, and performance or query optimization. Prefer a clear, well-tested implementation of the core flows over breadth. If you find yourself building something not listed under Product, stop and confirm first.
