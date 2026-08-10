import { render, screen, waitForElementToBeRemoved, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'

import { shiftsApi, staffApi } from './api/scheduling'
import { App } from './App'
import { shift, staffMember } from './test/factories'

vi.mock('./api/scheduling', () => ({
  staffApi: { list: vi.fn(), create: vi.fn(), remove: vi.fn() },
  shiftsApi: { list: vi.fn(), create: vi.fn(), remove: vi.fn(), assign: vi.fn(), unassign: vi.fn() },
}))

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(staffApi.list).mockResolvedValue([staffMember({ name: 'Sam Server' })])
  vi.mocked(shiftsApi.list).mockResolvedValue([shift()])
})

async function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
  await waitForElementToBeRemoved(() => screen.queryByText('Loading…'))
}

it('sends an unknown path to the schedule', async () => {
  await renderAt('/')

  // Found asynchronously: the redirect lands a render after the load finishes.
  expect(await screen.findByRole('heading', { name: 'Schedule' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Staff' })).not.toBeInTheDocument()
})

it('shows one page at a time', async () => {
  await renderAt('/staff')

  expect(screen.getByRole('heading', { name: 'Staff' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Schedule' })).not.toBeInTheDocument()
})

it('switches pages from the nav without reloading the data', async () => {
  const user = userEvent.setup()
  await renderAt('/schedule')

  const nav = screen.getByRole('navigation', { name: 'Main' })
  await user.click(within(nav).getByRole('link', { name: 'Staff' }))

  expect(screen.getByRole('heading', { name: 'Staff' })).toBeInTheDocument()
  // Both collections are held above the routes, so navigating is not a refetch.
  expect(staffApi.list).toHaveBeenCalledTimes(1)
  expect(shiftsApi.list).toHaveBeenCalledTimes(1)
})

it('marks the current page in the nav', async () => {
  await renderAt('/staff')

  const nav = screen.getByRole('navigation', { name: 'Main' })
  expect(within(nav).getByRole('link', { name: 'Staff' })).toHaveAttribute('aria-current', 'page')
  expect(within(nav).getByRole('link', { name: 'Schedule' })).not.toHaveAttribute('aria-current')
})
