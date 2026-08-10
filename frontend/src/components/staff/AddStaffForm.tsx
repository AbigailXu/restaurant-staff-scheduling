import { useState } from 'react'

import { ApiError } from '../../api/client'
import { staffApi } from '../../api/scheduling'
import { ROLES, ROLE_LABELS, type NewStaffMember, type Role } from '../../api/types'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { controlClasses, Field } from '../ui/Field'

const EMPTY_FORM: NewStaffMember = { name: '', role: 'server', phone: '' }

interface AddStaffFormProps {
  onAdded: () => Promise<void>
}

export function AddStaffForm({ onAdded }: AddStaffFormProps) {
  const [form, setForm] = useState<NewStaffMember>(EMPTY_FORM)
  const [error, setError] = useState<ApiError | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  function update<K extends keyof NewStaffMember>(field: K, value: NewStaffMember[K]) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setIsSaving(true)
    setError(null)

    try {
      await staffApi.create(form)
      await onAdded()
      setForm(EMPTY_FORM)
    } catch (caught) {
      // The API owns validation, so its per-field messages are rendered as-is
      // rather than being duplicated with a client-side rule set that could
      // drift from the server's.
      setError(caught instanceof ApiError ? caught : new ApiError(0, {}, 'Something went wrong.'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <Alert messages={error?.generalErrors ?? []} />

      <Field label="Name" errors={error?.errorsFor('name')}>
        {(props) => (
          <input
            {...props}
            className={controlClasses}
            value={form.name}
            onChange={(event) => update('name', event.target.value)}
            placeholder="Alex Adams"
          />
        )}
      </Field>

      <Field label="Role" errors={error?.errorsFor('role')}>
        {(props) => (
          <select
            {...props}
            className={controlClasses}
            value={form.role}
            onChange={(event) => update('role', event.target.value as Role)}
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        )}
      </Field>

      <Field label="Phone" errors={error?.errorsFor('phone')}>
        {(props) => (
          <input
            {...props}
            type="tel"
            className={controlClasses}
            value={form.phone}
            onChange={(event) => update('phone', event.target.value)}
            placeholder="(306) 555-0142"
          />
        )}
      </Field>

      <Button type="submit" disabled={isSaving} className="self-start">
        {isSaving ? 'Adding…' : 'Add staff member'}
      </Button>
    </form>
  )
}
