import { useState } from 'react'

import { staffApi } from '../../api/scheduling'
import type { StaffMember } from '../../api/types'
import { asErrorMessage, useMutation } from '../../hooks/useMutation'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { RoleBadge } from '../ui/RoleBadge'

interface StaffListProps {
  staff: StaffMember[]
  onChanged: () => Promise<void>
}

export function StaffList({ staff, onChanged }: StaffListProps) {
  const [removingId, setRemovingId] = useState<number | null>(null)
  const { error, run } = useMutation(asErrorMessage)

  async function handleRemove(member: StaffMember) {
    setRemovingId(member.id)

    await run(async () => {
      await staffApi.remove(member.id)
      await onChanged()
    })
    setRemovingId(null)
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
