import type { ReactNode } from 'react'

interface PanelProps {
  title: string
  description?: string
  children: ReactNode
}

export function Panel({ title, description, children }: PanelProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      {description && <p className="mt-1 mb-4 text-sm text-slate-500">{description}</p>}
      <div className={description ? '' : 'mt-4'}>{children}</div>
    </section>
  )
}
