import type { StaffMember } from '../api/types'
import { AddStaffForm } from '../components/staff/AddStaffForm'
import { StaffList } from '../components/staff/StaffList'
import { Panel } from '../components/ui/Panel'

interface StaffPageProps {
  staff: StaffMember[]
  onChanged: () => Promise<void>
}

export function StaffPage({ staff, onChanged }: StaffPageProps) {
  return (
    <Panel title="Staff" description="Everyone who can be scheduled.">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <StaffList staff={staff} onChanged={onChanged} />

        <div className="lg:order-last lg:border-l lg:border-slate-200 lg:pl-6">
          <h3 className="mb-3 text-sm font-semibold text-slate-500">Add a staff member</h3>
          <AddStaffForm onAdded={onChanged} />
        </div>
      </div>
    </Panel>
  )
}
