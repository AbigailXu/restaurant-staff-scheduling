import { staffApi } from '../../api/scheduling'
import { ROLES, ROLE_LABELS, type NewStaffMember, type Role } from '../../api/types'
import { useFormState } from '../../hooks/useFormState'
import { asApiError, useMutation } from '../../hooks/useMutation'
import { Alert } from '../ui/Alert'
import { Button } from '../ui/Button'
import { controlClasses, Field } from '../ui/Field'

const EMPTY_FORM: NewStaffMember = { name: '', role: 'server', phone: '' }
const emptyForm = () => EMPTY_FORM

interface AddStaffFormProps {
  onAdded: () => Promise<void>
}

export function AddStaffForm({ onAdded }: AddStaffFormProps) {
  const { form, reset, update } = useFormState(emptyForm)
  const { error, isPending, run } = useMutation(asApiError)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    await run(async () => {
      await staffApi.create(form)
      await onAdded()
      reset()
    })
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

      <Button type="submit" disabled={isPending} className="self-start">
        {isPending ? 'Adding…' : 'Add staff member'}
      </Button>
    </form>
  )
}
