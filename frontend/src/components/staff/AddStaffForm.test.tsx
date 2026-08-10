import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from '../../api/client'
import { staffApi } from '../../api/scheduling'
import { staffMember } from '../../test/factories'
import { AddStaffForm } from './AddStaffForm'

vi.mock('../../api/scheduling', () => ({
  staffApi: { create: vi.fn(), list: vi.fn(), remove: vi.fn() },
}))

const onAdded = vi.fn().mockResolvedValue(undefined)

beforeEach(() => {
  vi.clearAllMocks()
})

async function fillIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Name'), 'Casey Cook')
  await user.selectOptions(screen.getByLabelText('Role'), 'cook')
  await user.type(screen.getByLabelText('Phone'), '(306) 555-0142')
}

it('submits the form and clears it on success', async () => {
  const user = userEvent.setup()
  vi.mocked(staffApi.create).mockResolvedValue(staffMember({ name: 'Casey Cook', role: 'cook' }))

  render(<AddStaffForm onAdded={onAdded} />)
  await fillIn(user)
  await user.click(screen.getByRole('button', { name: /add staff member/i }))

  expect(staffApi.create).toHaveBeenCalledWith({
    name: 'Casey Cook',
    role: 'cook',
    phone: '(306) 555-0142',
  })
  expect(onAdded).toHaveBeenCalled()
  expect(screen.getByLabelText('Name')).toHaveValue('')
})

describe('when the API rejects the input', () => {
  const rejection = new ApiError(
    400,
    {
      name: ['This field may not be blank.'],
      phone: ['Enter a valid phone number, for example (306) 555-0142.'],
    },
    'This field may not be blank.',
  )

  it('shows each message against the input it belongs to', async () => {
    const user = userEvent.setup()
    vi.mocked(staffApi.create).mockRejectedValue(rejection)

    render(<AddStaffForm onAdded={onAdded} />)
    await user.click(screen.getByRole('button', { name: /add staff member/i }))

    const nameInput = await screen.findByLabelText('Name')
    const phoneInput = screen.getByLabelText('Phone')

    // aria-describedby ties each message to its control, so the error reaches
    // screen readers rather than only being visible next to the field.
    expect(nameInput).toHaveAccessibleDescription('This field may not be blank.')
    expect(phoneInput).toHaveAccessibleDescription(/valid phone number/)
    expect(nameInput).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps what was typed so it can be corrected', async () => {
    const user = userEvent.setup()
    vi.mocked(staffApi.create).mockRejectedValue(rejection)

    render(<AddStaffForm onAdded={onAdded} />)
    await fillIn(user)
    await user.click(screen.getByRole('button', { name: /add staff member/i }))

    expect(await screen.findByLabelText('Name')).toHaveValue('Casey Cook')
    expect(onAdded).not.toHaveBeenCalled()
  })
})
