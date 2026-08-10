import type { ButtonHTMLAttributes } from 'react'

type Variant = 'primary' | 'secondary' | 'danger'

const VARIANT_CLASSES: Record<Variant, string> = {
  primary: 'bg-slate-900 text-white hover:bg-slate-700 disabled:bg-slate-400',
  secondary: 'border border-slate-300 text-slate-700 hover:bg-slate-100 disabled:text-slate-400',
  danger: 'text-red-700 hover:bg-red-50 disabled:text-red-300',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
}

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={
        'rounded-md px-3 py-2 text-sm font-medium transition-colors ' +
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 ' +
        'disabled:cursor-not-allowed ' +
        `${VARIANT_CLASSES[variant]} ${className}`
      }
    />
  )
}
