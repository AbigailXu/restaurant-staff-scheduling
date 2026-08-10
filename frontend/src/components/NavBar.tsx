import { NavLink } from 'react-router-dom'

const LINKS = [
  { to: '/schedule', label: 'Schedule' },
  { to: '/staff', label: 'Staff' },
]

function linkClasses({ isActive }: { isActive: boolean }): string {
  return (
    'rounded-md px-3 py-2 text-sm font-medium transition-colors ' +
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 ' +
    (isActive
      ? 'bg-slate-900 text-white'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')
  )
}

export function NavBar() {
  return (
    // `nav` is labelled because a screen reader listing landmarks needs to tell
    // this apart from any other navigation on the page.
    <nav aria-label="Main" className="flex gap-1">
      {LINKS.map(({ to, label }) => (
        <NavLink key={to} to={to} className={linkClasses}>
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
