import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../../api/client'
import { shiftsApi } from '../../api/scheduling'
import { shift, staffMember } from '../../test/factories'
import { AssignControl } from './AssignControl'

vi.mock('../../api/scheduling', () => ({
  shiftsApi: { assign: vi.fn(), unassign: vi.fn() },
}))

const ROSTER = [
  staffMember({ id: 1, name: 'Sam Server', role: 'server' }),
  staffMember({ id: 2, name: 'Robin Relief', role: 'server' }),
  staffMember({ id: 3, name: 'Casey Cook', role: 'cook' }),
  staffMember({ id: 4, name: 'Alex Adams', role: 'manager' }),
]

const onChanged = vi.fn().mockResolvedValue(undefined)

beforeEach(() => {
  vi.clearAllMocks()
})

describe('the staff picker', () => {
  it('offers only staff holding the role the shift requires', () => {
    render(<AssignControl shift={shift({ required_role: 'server' })} staff={ROSTER} onChanged={onChanged} />)

    const options = screen.getAllByRole('option').map((option) => option.textContent)

    expect(options).toContain('Sam Server')
    expect(options).toContain('Robin Relief')
    // A mismatched assignment is rejected by the API; the UI makes it
    // unreachable rather than merely erroring after the fact.
    expect(options).not.toContain('Casey Cook')
    expect(options).not.toContain('Alex Adams')
  })

  it('explains itself when nobody on the roster holds the role', () => {
    const cooksOnly = ROSTER.filter((member) => member.role === 'cook')

    render(<AssignControl shift={shift({ required_role: 'manager' })} staff={cooksOnly} onChanged={onChanged} />)

    expect(screen.getByText(/no managers on the roster yet/i)).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })

  it('keeps Assign disabled until someone is chosen', async () => {
    const user = userEvent.setup()
    render(<AssignControl shift={shift()} staff={ROSTER} onChanged={onChanged} />)

    const assign = screen.getByRole('button', { name: 'Assign' })
    expect(assign).toBeDisabled()

    await user.selectOptions(screen.getByRole('combobox'), '1')
    expect(assign).toBeEnabled()
  })
})

describe('assigning', () => {
  it('sends the chosen staff member and refreshes', async () => {
    const user = userEvent.setup()
    vi.mocked(shiftsApi.assign).mockResolvedValue(shift())

    render(<AssignControl shift={shift({ id: 7 })} staff={ROSTER} onChanged={onChanged} />)

    await user.selectOptions(screen.getByRole('combobox'), '2')
    await user.click(screen.getByRole('button', { name: 'Assign' }))

    expect(shiftsApi.assign).toHaveBeenCalledWith(7, 2)
    expect(onChanged).toHaveBeenCalled()
  })

  it("shows the server's message when the assignment is refused", async () => {
    const user = userEvent.setup()
    // Double-booking is invisible to the client — only the server knows the
    // rest of the schedule, so its message is what gets shown.
    vi.mocked(shiftsApi.assign).mockRejectedValue(
      new ApiError(
        400,
        { staff_id: ['Sam Server is already working 17:00–23:00 on 2026-08-11.'] },
        'Sam Server is already working 17:00–23:00 on 2026-08-11.',
      ),
    )

    render(<AssignControl shift={shift()} staff={ROSTER} onChanged={onChanged} />)

    await user.selectOptions(screen.getByRole('combobox'), '1')
    await user.click(screen.getByRole('button', { name: 'Assign' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('already working')
  })
})

describe('a filled shift', () => {
  it('names the assignee and offers to unassign', async () => {
    const user = userEvent.setup()
    vi.mocked(shiftsApi.unassign).mockResolvedValue(shift())

    const filled = shift({ id: 9, assigned_staff: staffMember({ id: 1, name: 'Sam Server' }) })
    render(<AssignControl shift={filled} staff={ROSTER} onChanged={onChanged} />)

    expect(screen.getByText('Sam Server')).toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Unassign' }))

    expect(shiftsApi.unassign).toHaveBeenCalledWith(9)
    expect(onChanged).toHaveBeenCalled()
  })
})
