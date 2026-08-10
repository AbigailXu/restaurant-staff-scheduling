import type { Shift, StaffMember } from '../../api/types'
import { formatDate, groupByDate } from '../../utils/format'
import { ShiftRow } from './ShiftRow'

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
              <ShiftRow key={shift.id} shift={shift} staff={staff} onChanged={onChanged} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
