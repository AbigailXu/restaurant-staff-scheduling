import { useState } from 'react'

import { shiftsApi } from '../../api/scheduling'
import { ROLE_LABELS, type Shift, type StaffMember } from '../../api/types'
import { asErrorMessage, useMutation } from '../../hooks/useMutation'
import { Button } from '../ui/Button'
import { controlClasses } from '../ui/Field'

interface AssignControlProps {
  shift: Shift
  /** The full roster; this component narrows it to who is eligible. */
  staff: StaffMember[]
  onChanged: () => Promise<void>
}

const UNSELECTED = ''

export function AssignControl({ shift, staff, onChanged }: AssignControlProps) {
  const [selectedId, setSelectedId] = useState<string>(UNSELECTED)
  const { error, isPending, run: mutate } = useMutation(asErrorMessage)

  // Only staff holding the required role are offered, so a mismatched
  // assignment cannot be constructed here. The API enforces the same rule and
  // will reject one anyway — this makes the invalid choice unreachable rather
  // than merely rejected.
  const eligibleStaff = staff.filter((member) => member.role === shift.required_role)
  const roleLabel = ROLE_LABELS[shift.required_role].toLowerCase()

  async function run(action: () => Promise<unknown>) {
    await mutate(async () => {
      await action()
      await onChanged()
      setSelectedId(UNSELECTED)
    })
  }

  if (shift.assigned_staff) {
    return (
      <div className="flex w-full flex-col gap-1 sm:w-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
          <span className="text-sm text-slate-700">
            Assigned to <span className="font-medium">{shift.assigned_staff.name}</span>
          </span>
          <Button
            variant="secondary"
            disabled={isPending}
            onClick={() => run(() => shiftsApi.unassign(shift.id))}
          >
            {isPending ? 'Working…' : 'Unassign'}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    )
  }

  if (eligibleStaff.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        No {roleLabel}s on the roster yet — add one to fill this shift.
      </p>
    )
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-initial">
      <div className="flex min-w-0 flex-nowrap items-center gap-2">
        <label htmlFor={`assign-${shift.id}`} className="sr-only">
          Assign a {roleLabel} to this shift
        </label>

        <select
          id={`assign-${shift.id}`}
          className={`${controlClasses} min-w-0 flex-1 py-1.5 text-sm sm:flex-initial`}
          value={selectedId}
          onChange={(event) => setSelectedId(event.target.value)}
        >
          <option value={UNSELECTED}>Choose a {roleLabel}…</option>
          {eligibleStaff.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>

        <Button
          disabled={selectedId === UNSELECTED || isPending}
          onClick={() => run(() => shiftsApi.assign(shift.id, Number(selectedId)))}
        >
          {isPending ? 'Assigning…' : 'Assign'}
        </Button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  )
}
