import { useState } from 'react'

import { ApiError } from '../../api/client'
import { staffApi } from '../../api/scheduling'
import type { StaffMember } from '../../api/types'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { RoleBadge } from '../ui/RoleBadge'

interface StaffListProps {
  staff: StaffMember[]
  onChanged: () => Promise<void>
}

export function StaffList({ staff, onChanged }: StaffListProps) {
  const [error, setError] = useState<string | null>(null)
  const [removingId, setRemovingId] = useState<number | null>(null)

  async function handleRemove(member: StaffMember) {
    setRemovingId(member.id)
    setError(null)

    try {
      await staffApi.remove(member.id)
      await onChanged()
    } catch (caught) {
      // The backend refuses to delete anyone still holding shifts (409) — its
      // message already says what to do about it.
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong.')
    } finally {
      setRemovingId(null)
    }
  }

  if (staff.length === 0) {
    return <p className="text-sm text-slate-500">No staff yet. Add someone to start scheduling.</p>
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert messages={[error]} />}

      <ul className="divide-y divide-slate-200">
        {staff.map((member) => (
          <li key={member.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium text-slate-900">{member.name}</span>
                <RoleBadge role={member.role} />
              </div>
              <a
                href={`tel:${member.phone}`}
                className="text-sm text-slate-500 hover:text-slate-700"
              >
                {member.phone}
              </a>
            </div>

            <Button
              variant="danger"
              onClick={() => handleRemove(member)}
              disabled={removingId === member.id}
              aria-label={`Remove ${member.name}`}
            >
              {removingId === member.id ? 'Removing…' : 'Remove'}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
