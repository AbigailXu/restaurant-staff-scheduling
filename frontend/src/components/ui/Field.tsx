import type { ReactNode } from 'react'
import { useId } from 'react'

interface FieldProps {
  label: string
  errors?: string[]
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode
}

/**
 * A labelled form control with its validation messages.
 *
 * Takes a render prop so the label, the error text, and the control stay wired
 * together by id — the error is announced to screen readers rather than only
 * being visible.
 */
export function Field({ label, errors = [], children }: FieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const hasErrors = errors.length > 0

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>

      {children({
        id,
        'aria-invalid': hasErrors,
        'aria-describedby': hasErrors ? errorId : undefined,
      })}

      {hasErrors && (
        <p id={errorId} role="alert" className="text-sm text-red-700">
          {errors.join(' ')}
        </p>
      )}
    </div>
  )
}

export const controlClasses =
  'rounded-md border border-slate-300 px-3 py-2 text-slate-900 shadow-xs ' +
  'focus:border-slate-500 focus:outline-2 focus:outline-offset-1 focus:outline-slate-500 ' +
  'aria-invalid:border-red-500 disabled:bg-slate-100 disabled:text-slate-500'
