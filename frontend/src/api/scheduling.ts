import { api } from './client'
import type { NewShift, NewStaffMember, Shift, StaffMember } from './types'

export const staffApi = {
  list: () => api.get<StaffMember[]>('/api/staff/'),
  create: (staff: NewStaffMember) => api.post<StaffMember>('/api/staff/', staff),
  remove: (id: number) => api.delete<void>(`/api/staff/${id}/`),
}

export const shiftsApi = {
  list: () => api.get<Shift[]>('/api/shifts/'),
  create: (shift: NewShift) => api.post<Shift>('/api/shifts/', shift),
  remove: (id: number) => api.delete<void>(`/api/shifts/${id}/`),

  // Assignment is a distinct operation on the API rather than a field edit, so
  // it is a distinct call here too.
  assign: (shiftId: number, staffId: number) =>
    api.post<Shift>(`/api/shifts/${shiftId}/assign/`, { staff_id: staffId }),
  unassign: (shiftId: number) => api.post<Shift>(`/api/shifts/${shiftId}/unassign/`),
}
