/** Shapes returned by the scheduling API. Declared once and shared, so a field
 * rename shows up as a type error everywhere it is read rather than in one
 * component at a time. */

export const ROLES = ['server', 'cook', 'manager'] as const

export type Role = (typeof ROLES)[number]

export const ROLE_LABELS: Record<Role, string> = {
  server: 'Server',
  cook: 'Cook',
  manager: 'Manager',
}

export interface StaffMember {
  id: number
  name: string
  role: Role
  phone: string
}

export interface Shift {
  id: number
  /** ISO date, `YYYY-MM-DD`. */
  date: string
  /** 24-hour `HH:MM:SS`. */
  start_time: string
  end_time: string
  required_role: Role
  /** `null` means the shift is open. */
  assigned_staff: StaffMember | null
}

export type NewStaffMember = Omit<StaffMember, 'id'>

export interface NewShift {
  date: string
  start_time: string
  end_time: string
  required_role: Role
}
