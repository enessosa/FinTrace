import { BaseStyles, ThemeProvider } from '@primer/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createReserve, fetchMonthPlans, saveMonthAmounts, saveMonthBalance, updateMonthEntry, type MonthPlan } from '../api/months'
import { addMonths, currentMonth, formatMonth } from '../lib/month'
import MonthPage from './MonthPage'

vi.mock('../api/months', () => ({
  fetchMonthPlans: vi.fn(),
  fetchReserves: vi.fn(() => Promise.resolve([])),
  createReserve: vi.fn(() => Promise.resolve()),
  updateMonthEntry: vi.fn(() => Promise.resolve()),
  saveMonthAmounts: vi.fn(() => Promise.resolve()),
  saveMonthBalance: vi.fn(() => Promise.resolve()),
}))

const entry = { id: 7, name: 'Zahnarzt', amount: 80, type: 'EXPENSE' as const, month: currentMonth(), dueDate: null, done: false }

const start = { main: 50, reserves: 250, savings: 1000, depot: 5000, salary: 'PENDING' as const }
const end = { main: 0, reserves: 250, savings: 1300, depot: 5500, salary: null }

function planFor(month: string): MonthPlan {
  return {
    month, amountsOnce: false, income: 2500, extraIncome: 0, investment: 500, reserves: 200, reservesPlanned: 200, rest: 1800, savings: 300, spending: 0, mainTarget: 80, mainFromIncome: 80, incomeLeft: 1420,
    mainNeeded: 80, mainOpen: 80, free: 1420, subscriptionsTotal: 0, fixedTotal: 0, entriesTotal: 80,
    reservesNeeded: 200, reservesBalance: 200, reservesPayout: 0, start: null, end: null, subscriptions: [], fixedExpenses: [], entries: [entry], reserveMonths: [],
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

  it('puts the required balance of each account first', async () => {
    vi.mocked(fetchMonthPlans).mockImplementation((from, count) =>
      Promise.resolve(
        Array.from({ length: count }, (_, i) => ({ ...planFor(addMonths(from, i)), start, end, mainFromIncome: 30, reserves: 0 })),
      ),
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Nächster Monat' }))
    const card = (text: string) => screen.getByText(text).closest('.stat')
    await waitFor(() => expect(card('Es fehlen 30,00 €')).toHaveTextContent('Main80,00 €Da sind 50,00 €'))
    expect(card('Reicht aus')).toHaveTextContent('Rückstellungen200,00 €Da sind 250,00 €')
    expect(screen.getByText(/300,00 € geplant/).closest('.stat')).toHaveTextContent('Sparkonto1.300,00 €')
  })

  it('checks the end-of-month balance against the next month', async () => {
    vi.mocked(fetchMonthPlans).mockImplementation((from, count) =>
      Promise.resolve(
        Array.from({ length: count }, (_, i) => ({
          ...planFor(addMonths(from, i)),
          ...(i === 1 ? { start: { ...start, main: 90, salary: 'DISTRIBUTED' as const }, end, mainFromIncome: 0, reserves: 0 } : {}),
        })),
      ),
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Nächster Monat' }))
    const following = formatMonth(addMonths(currentMonth(), 2))
    expect(await screen.findByText(`So viel muss für ${following} drauf sein`)).toBeInTheDocument()
    expect(screen.getByText(`Reicht das Geld für ${following}?`)).toBeInTheDocument()
    expect(screen.getByText(/ist schon verteilt/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Stände ändern' }))
    expect(screen.getByRole('radio', { name: /^Ende/ })).toBeChecked()
    expect(screen.getByRole('textbox', { name: 'Main' })).toHaveValue('90')
  })

  it('marks an entry as paid', async () => {
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Zahnarzt erledigt' }))
    const { id, ...input } = entry
    await waitFor(() => expect(updateMonthEntry).toHaveBeenCalledWith(id, { ...input, done: true }))
  })

  it('plans the leftover for the savings account in this month only', async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Aufs Sparkonto einplanen' }))
    await waitFor(() =>
      expect(saveMonthAmounts).toHaveBeenCalledWith(currentMonth(), {
        income: 2500, investment: 500, savings: 1720, spending: 0, onward: false,
      }),
    )
  })

  it('saves an end-of-month stocktake as entered and stays in the month', async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Bestand aufnehmen' }))
    fireEvent.click(screen.getByRole('radio', { name: /^Ende/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Main' }), { target: { value: '265,96' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Rückstellungen' }), { target: { value: '306' } })
    // ohne Angabe zum Gehalt wäre unklar, was noch dazukommt
    expect(screen.getByRole('button', { name: 'Speichern' })).toBeDisabled()
    fireEvent.click(screen.getByRole('radio', { name: 'Schon verteilt' }))
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() =>
      expect(saveMonthBalance).toHaveBeenCalledWith(addMonths(currentMonth(), 1), {
        main: 265.96, reserves: 306, savings: 0, depot: 0, salary: 'DISTRIBUTED',
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(fetchMonthPlans).toHaveBeenLastCalledWith(currentMonth(), 6)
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
