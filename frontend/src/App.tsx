import { useCallback } from 'react'

import { shiftsApi, staffApi } from './api/scheduling'
import type { Shift, StaffMember } from './api/types'
import { AddStaffForm } from './components/staff/AddStaffForm'
import { StaffList } from './components/staff/StaffList'
import { CreateShiftForm } from './components/shifts/CreateShiftForm'
import { ShiftList } from './components/shifts/ShiftList'
import { Alert } from './components/ui/Alert'
import { Panel } from './components/ui/Panel'
import { useResource } from './hooks/useResource'

const NO_STAFF: StaffMember[] = []
const NO_SHIFTS: Shift[] = []

export function App() {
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
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6">
          <h1 className="text-xl font-semibold text-slate-900">Staff scheduling</h1>
          <p className="text-sm text-slate-500">Manage your roster and fill the week's shifts.</p>
        </div>
      </header>

      <main className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6 sm:px-6">
        {/* Deduplicated: both lists fail the same way when the API is unreachable. */}
        <Alert messages={[...new Set(loadErrors)]} />

        {isLoading ? (
          <p className="text-sm text-slate-500">Loading…</p>
        ) : (
          <>
            <Panel
              title="Schedule"
              description="Shifts are created open, then assigned. Only staff with the required role can be picked."
            >
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
                <ShiftList shifts={shifts.data} staff={staff.data} onChanged={reloadAll} />

                <div className="lg:order-last lg:border-l lg:border-slate-200 lg:pl-6">
                  <h3 className="mb-3 text-sm font-semibold text-slate-500">Add a shift</h3>
                  <CreateShiftForm onCreated={reloadAll} />
                </div>
              </div>
            </Panel>

            <Panel title="Staff" description="Everyone who can be scheduled.">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
                <StaffList staff={staff.data} onChanged={reloadAll} />

                <div className="lg:order-last lg:border-l lg:border-slate-200 lg:pl-6">
                  <h3 className="mb-3 text-sm font-semibold text-slate-500">Add a staff member</h3>
                  <AddStaffForm onAdded={reloadAll} />
                </div>
              </div>
            </Panel>
          </>
        )}
      </main>
    </div>
  )
}
