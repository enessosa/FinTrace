import { BaseStyles, ThemeProvider } from '@primer/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createReserve, deleteMonthAmounts, fetchMonthPlans, saveMonthBalance, type MonthPlan } from '../api/months'
import { addMonths, formatMonth, planningMonth } from '../lib/month'
import MonthPage from './MonthPage'

vi.mock('../api/months', () => ({
  fetchMonthPlans: vi.fn(),
  fetchReserves: vi.fn(() => Promise.resolve([])),
  createReserve: vi.fn(() => Promise.resolve()),
  deleteMonthAmounts: vi.fn(() => Promise.resolve()),
  saveMonthBalance: vi.fn(() => Promise.resolve()),
}))

const month = planningMonth()

const unknown: MonthPlan = {
  month, amountsOnce: false, income: 2500, investment: 500, spending: 300, plannedBefore: null, spentBefore: null,
  subscriptionsTotal: 20, source: 'UNKNOWN', shortfall: 0, reserveMonths: [],
  start: { main: 2500, reserves: 0, savings: 0, depot: 0 },
  target: { main: 400, reserves: 200, savings: 1400, depot: 500 },
}

const distributed: MonthPlan = {
  ...unknown,
  source: 'MEASURED_DISTRIBUTED',
  plannedBefore: 400,
  spentBefore: 520,
  start: { main: 650, reserves: 250, savings: 900, depot: 6000 },
  target: { main: 400, reserves: 200, savings: 1200, depot: 6000 },
}

function renderPage(plan: MonthPlan) {
  vi.mocked(fetchMonthPlans).mockImplementation((from, count) =>
    Promise.resolve(Array.from({ length: count }, (_, i) => ({ ...plan, month: addMonths(from, i) }))),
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
}

const card = (label: string) => screen.getAllByText(label).map((e) => e.closest('.stat')).find(Boolean)

describe('MonthPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the target balances and the corrections after distributing', async () => {
    renderPage(distributed)
    expect(await screen.findByText(`So viel soll Anfang ${formatMonth(month)} drauf sein`)).toBeInTheDocument()
    expect(card('Main')).toHaveTextContent('Main400,00 €Jetzt 650,00 €250,00 € zu viel')
    expect(card('Rückstellungen')).toHaveTextContent('200,00 €Jetzt 250,00 €50,00 € zu viel')
    expect(card('Sparkonto')).toHaveTextContent('1.200,00 €Jetzt 900,00 €300,00 € dazu')
    expect(card('Depot')).toHaveTextContent('6.000,00 €Passt')
    expect(screen.getByText(/ausgegeben:/)).toHaveTextContent('520,00 € (geplant: 400,00 €)')
    expect(screen.getByText('Prognose: Kontostände am Monatsanfang')).toBeInTheDocument()
  })

  it('asks for the balances first and saves them as entered', async () => {
    renderPage(unknown)
    expect(await screen.findByText(/Trag einmal deine Kontostände ein/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Kontostände eintragen' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Main' }), { target: { value: '265,96' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Rückstellungen' }), { target: { value: '306' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Gehalt schon verteilt' }))
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() =>
      expect(saveMonthBalance).toHaveBeenCalledWith(month, { main: 265.96, reserves: 306, savings: 0, depot: 0, distributed: true }),
    )
  })

  it('switches months', async () => {
    renderPage(unknown)
    fireEvent.click(await screen.findByRole('button', { name: 'Nächster Monat' }))
    await waitFor(() => expect(fetchMonthPlans).toHaveBeenLastCalledWith(addMonths(month, 1), 6))
  })

  it('takes amounts from the budget and can reset an exception', async () => {
    renderPage({ ...distributed, amountsOnce: true })
    expect(await screen.findByText('Nur für diesen Monat')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }))
    await waitFor(() => expect(deleteMonthAmounts).toHaveBeenCalledWith(month))
  })

  it('creates a reserve with a due date and previews the monthly rate', async () => {
    renderPage(unknown)
    fireEvent.click(await screen.findByRole('button', { name: 'Rückstellung' }))
    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Steuer' } })
    fireEvent.change(screen.getByRole('textbox', { name: /^Betrag/ }), { target: { value: '600' } })
    const dueMonth = addMonths(month, 2)
    fireEvent.change(screen.getByRole('combobox', { name: 'Fällig im' }), { target: { value: dueMonth } })
    expect(screen.getByText(/3 Monate lang rund 200,00/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() =>
      expect(createReserve).toHaveBeenCalledWith({
        name: 'Steuer', amount: 600, alreadySaved: 0, startMonth: month, monthly: false, debited: false, dueMonth, dueDate: null, paidOn: null,
      }),
    )
  })

  it('creates a fixed monthly reserve', async () => {
    renderPage(unknown)
    fireEvent.click(await screen.findByRole('button', { name: 'Rückstellung' }))
    fireEvent.click(screen.getByRole('button', { name: 'Jeden Monat fest' }))
    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Notgroschen' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Betrag pro Monat' }), { target: { value: '50' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Wird jeden Monat abgebucht' }))
    expect(screen.queryByRole('combobox', { name: 'Fällig im' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() =>
      expect(createReserve).toHaveBeenCalledWith({
        name: 'Notgroschen', amount: 50, alreadySaved: 0, startMonth: month, monthly: true, debited: false, dueMonth: null, dueDate: null, paidOn: null,
      }),
    )
  })
})
