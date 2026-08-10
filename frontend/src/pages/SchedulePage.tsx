import type { Shift, StaffMember } from '../api/types'
import { CreateShiftForm } from '../components/shifts/CreateShiftForm'
import { ShiftList } from '../components/shifts/ShiftList'
import { Panel } from '../components/ui/Panel'

interface SchedulePageProps {
  shifts: Shift[]
  /** The full roster — the assign picker narrows it to eligible staff. */
  staff: StaffMember[]
  onChanged: () => Promise<void>
}

export function SchedulePage({ shifts, staff, onChanged }: SchedulePageProps) {
  return (
    <Panel
      title="Schedule"
      description="Shifts are created open, then assigned. Only staff with the required role can be picked."
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ShiftList shifts={shifts} staff={staff} onChanged={onChanged} />

        <div className="lg:order-last lg:border-l lg:border-slate-200 lg:pl-6">
          <h3 className="mb-3 text-sm font-semibold text-slate-500">Add a shift</h3>
          <CreateShiftForm onCreated={onChanged} />
        </div>
      </div>
    </Panel>
  )
}
