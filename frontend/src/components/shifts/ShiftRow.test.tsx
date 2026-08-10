import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'

import { ApiError } from '../../api/client'
import { shiftsApi } from '../../api/scheduling'
import { shift, staffMember } from '../../test/factories'
import { ShiftRow } from './ShiftRow'

vi.mock('../../api/scheduling', () => ({
  shiftsApi: { remove: vi.fn(), assign: vi.fn(), unassign: vi.fn() },
}))

const onChanged = vi.fn().mockResolvedValue(undefined)

beforeEach(() => {
  vi.clearAllMocks()
})

function renderRow(overrides = {}) {
  return render(
    <ul>
      <ShiftRow shift={shift(overrides)} staff={[]} onChanged={onChanged} />
    </ul>,
  )
}

it('does not delete on the first click', async () => {
  const user = userEvent.setup()
  renderRow()

  await user.click(screen.getByRole('button', { name: /^Delete 5:00 PM – 10:00 PM shift$/ }))

  // Deleting a shift is not undoable, so it takes a deliberate second step.
  expect(shiftsApi.remove).not.toHaveBeenCalled()
  expect(screen.getByText(/delete this shift\?/i)).toBeInTheDocument()
})

it('deletes once confirmed', async () => {
  const user = userEvent.setup()
  vi.mocked(shiftsApi.remove).mockResolvedValue(undefined)
  renderRow({ id: 7 })

  await user.click(screen.getByRole('button', { name: /shift$/ }))
  await user.click(screen.getByRole('button', { name: 'Delete shift' }))

  expect(shiftsApi.remove).toHaveBeenCalledWith(7)
  expect(onChanged).toHaveBeenCalled()
})

it('backs out on cancel', async () => {
  const user = userEvent.setup()
  renderRow()

  await user.click(screen.getByRole('button', { name: /shift$/ }))
  await user.click(screen.getByRole('button', { name: 'Cancel' }))

  expect(shiftsApi.remove).not.toHaveBeenCalled()
  expect(screen.queryByText(/delete this shift\?/i)).not.toBeInTheDocument()
})

it('names the assignee who would lose the shift', async () => {
  const user = userEvent.setup()
  renderRow({ assigned_staff: staffMember({ name: 'Sam Server' }) })

  await user.click(screen.getByRole('button', { name: /shift$/ }))

  expect(screen.getByText(/Sam Server is assigned to it/)).toBeInTheDocument()
})

it('says nothing about an assignee when the shift is open', async () => {
  const user = userEvent.setup()
  renderRow({ assigned_staff: null })

  await user.click(screen.getByRole('button', { name: /shift$/ }))

  expect(screen.getByText(/delete this shift\?/i)).toBeInTheDocument()
  expect(screen.queryByText(/is assigned to it/)).not.toBeInTheDocument()
})

it('surfaces a failure and keeps the row', async () => {
  const user = userEvent.setup()
  vi.mocked(shiftsApi.remove).mockRejectedValue(
    new ApiError(0, {}, 'Could not reach the server. Is the backend running?'),
  )
  renderRow()

  await user.click(screen.getByRole('button', { name: /shift$/ }))
  await user.click(screen.getByRole('button', { name: 'Delete shift' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server')
  // Still offering the action, rather than leaving a dead confirmation.
  expect(screen.getByRole('button', { name: 'Delete shift' })).toBeEnabled()
  expect(onChanged).not.toHaveBeenCalled()
})
