import { BaseStyles, ThemeProvider } from '@primer/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createReserve, fetchMonthPlans, updateMonthEntry, type MonthPlan } from '../api/months'
import { addMonths, currentMonth } from '../lib/month'
import MonthPage from './MonthPage'

vi.mock('../api/months', () => ({
  fetchMonthPlans: vi.fn(),
  fetchReserves: vi.fn(() => Promise.resolve([])),
  createReserve: vi.fn(() => Promise.resolve()),
  updateMonthEntry: vi.fn(() => Promise.resolve()),
}))

const entry = { id: 7, name: 'Zahnarzt', amount: 80, type: 'EXPENSE' as const, month: currentMonth(), dueDate: null, done: false }

function planFor(month: string): MonthPlan {
  return {
    month, income: 2500, extraIncome: 0, investment: 500, reserves: 200, rest: 1800, savings: 300, mainStays: 1500,
    mainNeeded: 80, mainOpen: 80, free: 1420, subscriptionsTotal: 0, fixedTotal: 0, entriesTotal: 80,
    reservesBalance: 200, reservesPayout: 0, subscriptions: [], fixedExpenses: [], entries: [entry], reserveMonths: [],
  }
}

describe('MonthPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(fetchMonthPlans).mockImplementation((from, count) =>
      Promise.resolve(Array.from({ length: count }, (_, i) => planFor(addMonths(from, i)))),
    )
    render(
      <ThemeProvider>
        <BaseStyles>
          <MemoryRouter>
            <MonthPage />
          </MemoryRouter>
        </BaseStyles>
      </ThemeProvider>,
    )
  })

  it('shows the calculation and switches months', async () => {
    expect((await screen.findByText('= Rest zum Ausgeben oder Sparen')).parentElement).toHaveTextContent('1.800,00')
    fireEvent.click(screen.getByRole('button', { name: 'Nächster Monat' }))
    await waitFor(() => expect(fetchMonthPlans).toHaveBeenLastCalledWith(addMonths(currentMonth(), 1), 6))
  })

  it('marks an entry as paid', async () => {
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Zahnarzt erledigt' }))
    const { id, ...input } = entry
    await waitFor(() => expect(updateMonthEntry).toHaveBeenCalledWith(id, { ...input, done: true }))
  })

  it('creates a reserve and previews the monthly rate', async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Rückstellung' }))
    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Steuer' } })
    fireEvent.change(screen.getByRole('textbox', { name: /^Betrag/ }), { target: { value: '600' } })
    const due = addMonths(currentMonth(), 2)
    fireEvent.change(screen.getByRole('combobox', { name: 'Fällig im' }), { target: { value: due } })
    expect(screen.getByText(/3 Monate lang rund 200,00/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() =>
      expect(createReserve).toHaveBeenCalledWith({
        name: 'Steuer', amount: 600, alreadySaved: 0, startMonth: currentMonth(), dueMonth: due, dueDate: null, paidOn: null,
      }),
    )
  })
})
