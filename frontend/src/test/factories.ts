import type { Shift, StaffMember } from '../api/types'

export function staffMember(overrides: Partial<StaffMember> = {}): StaffMember {
  return { id: 1, name: 'Sam Server', role: 'server', phone: '(306) 555-0142', ...overrides }
}

export function shift(overrides: Partial<Shift> = {}): Shift {
  return {
    id: 1,
    date: '2026-08-11',
    start_time: '17:00:00',
    end_time: '22:00:00',
    required_role: 'server',
    assigned_staff: null,
    ...overrides,
  }
}
