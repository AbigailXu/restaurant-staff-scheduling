import type { Shift, StaffMember } from '../../api/types'
import { formatDate, formatTimeRange, groupByDate } from '../../utils/format'
import { RoleBadge } from '../ui/RoleBadge'
import { AssignControl } from './AssignControl'

interface ShiftListProps {
  shifts: Shift[]
  staff: StaffMember[]
  onChanged: () => Promise<void>
}

export function ShiftList({ shifts, staff, onChanged }: ShiftListProps) {
  if (shifts.length === 0) {
    return <p className="text-sm text-slate-500">No shifts scheduled yet.</p>
  }

  return (
    <div className="flex flex-col gap-6">
      {groupByDate(shifts).map(([date, shiftsOnDate]) => (
        <section key={date} aria-labelledby={`day-${date}`}>
          <h3 id={`day-${date}`} className="mb-2 text-sm font-semibold text-slate-500">
            {formatDate(date)}
          </h3>

          <ul className="flex flex-col gap-2">
            {shiftsOnDate.map((shift) => (
              <li
                key={shift.id}
                className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-2">
                  <span className="font-medium text-slate-900">
                    {formatTimeRange(shift.start_time, shift.end_time)}
                  </span>
                  <RoleBadge role={shift.required_role} />
                  {!shift.assigned_staff && (
                    <span className="text-xs font-medium text-amber-700">Open</span>
                  )}
                </div>

                <AssignControl shift={shift} staff={staff} onChanged={onChanged} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
