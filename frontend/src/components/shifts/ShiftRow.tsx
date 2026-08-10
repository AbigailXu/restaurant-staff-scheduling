import { useState } from 'react'

import { ApiError } from '../../api/client'
import { shiftsApi } from '../../api/scheduling'
import type { Shift, StaffMember } from '../../api/types'
import { formatTimeRange } from '../../utils/format'
import { Button } from '../ui/Button'
import { TrashIcon } from '../ui/icons'
import { RoleBadge } from '../ui/RoleBadge'
import { AssignControl } from './AssignControl'

interface ShiftRowProps {
  shift: Shift
  staff: StaffMember[]
  onChanged: () => Promise<void>
}

export function ShiftRow({ shift, staff, onChanged }: ShiftRowProps) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const timeRange = formatTimeRange(shift.start_time, shift.end_time)

  async function handleDelete() {
    setIsDeleting(true)
    setError(null)

    try {
      await shiftsApi.remove(shift.id)
      await onChanged()
      // No need to reset the confirming state — the reload removes this row.
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong.')
      setIsDeleting(false)
    }
  }

  return (
    <li className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        {/* A time range split across two lines is hard to read at a glance. */}
        <span className="font-medium whitespace-nowrap text-slate-900">{timeRange}</span>
        <RoleBadge role={shift.required_role} />
        {!shift.assigned_staff && <span className="text-xs font-medium text-amber-700">Open</span>}
      </div>

      {isConfirmingDelete ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-slate-700">
            Delete this shift?
            {shift.assigned_staff && (
              // Worth naming: the manager may not have the roster in mind, and
              // this is the person who stops being scheduled.
              <> {shift.assigned_staff.name} is assigned to it.</>
            )}
          </p>

          <div className="flex gap-2">
            <Button variant="danger" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? 'Deleting…' : 'Delete shift'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setIsConfirmingDelete(false)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <AssignControl shift={shift} staff={staff} onChanged={onChanged} />

          {/* An icon rather than a text button: a per-row "Delete" pushed the
              longer rows onto a second line. The label carries the shift's
              time, since every row has one of these. */}
          <button
            type="button"
            onClick={() => setIsConfirmingDelete(true)}
            aria-label={`Delete ${timeRange} shift`}
            title="Delete shift"
            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500"
          >
            <TrashIcon />
          </button>
        </div>
      )}
    </li>
  )
}
