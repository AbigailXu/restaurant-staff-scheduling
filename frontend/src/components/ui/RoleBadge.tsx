import { ROLE_LABELS, type Role } from '../../api/types'

// Colour is a secondary cue only — the label always names the role, so this
// stays readable without relying on colour perception.
const ROLE_CLASSES: Record<Role, string> = {
  server: 'bg-sky-100 text-sky-900',
  cook: 'bg-amber-100 text-amber-900',
  manager: 'bg-violet-100 text-violet-900',
}

export function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${ROLE_CLASSES[role]}`}
    >
      {ROLE_LABELS[role]}
    </span>
  )
}
