# Frontend

React + TypeScript + Vite, styled with Tailwind CSS. Talks to the scheduling API described in the
[root README](../README.md).

## Running

`docker compose up` from the repo root runs this alongside the backend, and needs nothing installed
on the host. See the [root README](../README.md).

To run it directly instead, with the backend already up and the `frontend` container stopped:

```bash
nvm use        # reads .nvmrc → Node 22; skip if your default is already 20.19+
npm install    # first run only
npm run dev    # http://localhost:5173
```

Requires Node 20.19 or newer. On an older Node, Vite fails with a syntax error rather than a version
message — `nvm use` first if you hit that.

The API base URL defaults to `http://localhost:8000`. To point elsewhere, copy `.env.example` to
`.env` and set `VITE_API_BASE_URL`.

```bash
npm test           # vitest
npm run build      # typecheck + production build
npm run lint
```

## Structure

```
src/
  App.tsx       layout, data loading, routes
  api/          client.ts (fetch wrapper + ApiError), scheduling.ts (endpoints), types.ts
  pages/        SchedulePage (/schedule), StaffPage (/staff)
  components/
    NavBar      the two top-level links
    shifts/     ShiftList, ShiftRow, CreateShiftForm, AssignControl
    staff/      StaffList, AddStaffForm
    ui/         Field, Button, Alert, Panel, RoleBadge
  hooks/        useResource — load a collection, reload after mutations
  utils/        format.ts — date/time display, grouping
```

## Routing

Two routes, `/schedule` and `/staff`, with anything else redirecting to `/schedule` — the schedule
is what a manager opens the app to look at. Real routes rather than tab state, so each page is
linkable and the browser's back button behaves.

Both collections load in `App`, above the routes, rather than per page. The schedule needs the
roster for its assign picker, so a page-level load would fetch staff twice; hoisting them also means
switching pages does not refetch what is already on hand.

## Notes on the approach

**The API owns validation; the UI renders what it says.** There is no parallel client-side rule set
to drift out of sync. `ApiError` preserves DRF's per-field messages, and `Field` renders each one
against its input via `aria-describedby`, so errors are announced rather than merely visible. The
server's messages are more specific than anything the client could reconstruct — it knows that
*Devi Patel is already working 11:00–17:00*, and the browser does not.

**The staff picker only offers eligible people.** `AssignControl` filters the roster down to staff
holding the shift's required role, so a mismatched assignment cannot be constructed. The API
enforces the same rule and would reject one anyway; filtering makes the invalid choice unreachable
instead of merely refused. When nobody qualifies, the picker is replaced by "No cooks on the roster
yet — add one to fill this shift" rather than an empty dropdown.

The roster is filtered client-side from the list already loaded, rather than by requesting
`/api/staff/?role=` per shift. At one restaurant's scale that avoids a request per open shift for
data the page already has.

**Destructive actions confirm in place.** Deleting a shift takes two clicks — the row swaps to a
prompt that names the assignee who would stop being scheduled. Inline rather than `window.confirm`
or a modal: it keeps the shift being deleted visible next to the question, and it is testable
without stubbing a browser dialog. The trigger is an icon so a per-row button does not push longer
rows onto a second line.

**Mutations reload rather than patching local state.** The server applies rules the client does not
model — whether an assignment is allowed depends on the whole schedule — so re-reading after a
change is the honest way to stay in sync.

**Times are treated as strings, never `Date`s.** A shift is wall-clock time at the restaurant;
parsing `"17:00:00"` into a `Date` would drag the browser's timezone into a value that has none.
Dates are formatted through `Date.UTC` for the same reason, so the day cannot shift west of the
meridian.

## Known limitations

- **No edit for staff or shifts.** Both can be created and deleted; changing one means deleting and
  re-adding. The API supports `PATCH`, so this is a UI gap rather than a missing capability.
- **No filtering or date-range controls.** The whole schedule renders at once, grouped by day. The
  API supports `?date=`, `?role=`, and `?assigned=`, which is what a week picker would use.
- **Removing a staff member is not confirmed, but deleting a shift is.** The inconsistency is
  unintentional and staff should get the same two-step treatment. Staff removal at least fails safe
  — the API returns 409 if they hold shifts — but an accidental click on someone with no shifts
  deletes them outright.
- **Neither delete can be undone.** No soft delete, no undo window.
- **Errors clear only on the next attempt**, so a stale message stays visible until the form is
  resubmitted.
- **Deep links need a server-side fallback in production.** `npm run dev` serves `index.html` for
  unknown paths, so `/staff` loads directly; a static host would need the same rewrite rule or that
  URL 404s on refresh. Not an issue for local review.
