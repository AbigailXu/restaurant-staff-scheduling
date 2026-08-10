import { useState } from 'react'

import { ApiError } from '../../api/client'
import { shiftsApi } from '../../api/scheduling'
import { ROLES, ROLE_LABELS, type NewShift, type Role } from '../../api/types'
import { todayAsInputValue } from '../../utils/format'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { controlClasses, Field } from '../ui/Field'

function emptyForm(): NewShift {
  return { date: todayAsInputValue(), start_time: '17:00', end_time: '22:00', required_role: 'server' }
}

interface CreateShiftFormProps {
  onCreated: () => Promise<void>
}

export function CreateShiftForm({ onCreated }: CreateShiftFormProps) {
  const [form, setForm] = useState<NewShift>(emptyForm)
  const [error, setError] = useState<ApiError | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  function update<K extends keyof NewShift>(field: K, value: NewShift[K]) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setIsSaving(true)
    setError(null)

    try {
      // A new shift is always open; filling it is a separate step.
      await shiftsApi.create(form)
      await onCreated()
      setForm(emptyForm())
    } catch (caught) {
      setError(caught instanceof ApiError ? caught : new ApiError(0, {}, 'Something went wrong.'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <Alert messages={error?.generalErrors ?? []} />

      <Field label="Date" errors={error?.errorsFor('date')}>
        {(props) => (
          <input
            {...props}
            type="date"
            className={controlClasses}
            value={form.date}
            onChange={(event) => update('date', event.target.value)}
          />
        )}
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Start" errors={error?.errorsFor('start_time')}>
          {(props) => (
            <input
              {...props}
              type="time"
              className={controlClasses}
              value={form.start_time}
              onChange={(event) => update('start_time', event.target.value)}
            />
          )}
        </Field>

        <Field label="End" errors={error?.errorsFor('end_time')}>
          {(props) => (
            <input
              {...props}
              type="time"
              className={controlClasses}
              value={form.end_time}
              onChange={(event) => update('end_time', event.target.value)}
            />
          )}
        </Field>
      </div>

      <Field label="Role needed" errors={error?.errorsFor('required_role')}>
        {(props) => (
          <select
            {...props}
            className={controlClasses}
            value={form.required_role}
            onChange={(event) => update('required_role', event.target.value as Role)}
          >
            {ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        )}
      </Field>

      <p className="text-sm text-slate-500">
        Shifts cannot run past midnight — the end time must be later than the start time.
      </p>

      <Button type="submit" disabled={isSaving} className="self-start">
        {isSaving ? 'Creating…' : 'Create shift'}
      </Button>
    </form>
  )
}
