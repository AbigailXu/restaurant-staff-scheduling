import { useCallback } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { shiftsApi, staffApi } from './api/scheduling'
import type { Shift, StaffMember } from './api/types'
import { NavBar } from './components/NavBar'
import { Alert } from './components/ui/Alert'
import { useResource } from './hooks/useResource'
import { SchedulePage } from './pages/SchedulePage'
import { StaffPage } from './pages/StaffPage'

const NO_STAFF: StaffMember[] = []
const NO_SHIFTS: Shift[] = []

export function App() {
  // Both collections load here rather than per page: the schedule needs the
  // roster for its assign picker, and holding them at the top means switching
  // pages does not refetch what is already on hand.
  const staff = useResource(staffApi.list, NO_STAFF)
  const shifts = useResource(shiftsApi.list, NO_SHIFTS)
  const { reload: reloadStaff } = staff
  const { reload: reloadShifts } = shifts

  // Assigning changes a shift; removing staff can change both lists. Reloading
  // the pair keeps them consistent without tracking which mutation touches what.
  const reloadAll = useCallback(async () => {
    await Promise.all([reloadStaff(), reloadShifts()])
  }, [reloadStaff, reloadShifts])

  const loadErrors = [staff.loadError, shifts.loadError].filter(
    (message): message is string => message !== null,
  )
  const isLoading = staff.isLoading || shifts.isLoading

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Staff scheduling</h1>
            <p className="text-sm text-slate-500">Manage your roster and fill the week's shifts.</p>
          </div>

          <NavBar />
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6">
        {/* Deduplicated: both lists fail the same way when the API is unreachable. */}
        <Alert messages={[...new Set(loadErrors)]} />

        {isLoading ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : (
          <Routes>
            <Route
              path="/schedule"
              element={
                <SchedulePage shifts={shifts.data} staff={staff.data} onChanged={reloadAll} />
              }
            />
            <Route path="/staff" element={<StaffPage staff={staff.data} onChanged={reloadAll} />} />

            {/* The schedule is what a manager opens the app to look at. */}
            <Route path="*" element={<Navigate to="/schedule" replace />} />
          </Routes>
        )}
      </main>
    </div>
  )
}
