import { BaseStyles, ThemeProvider } from '@primer/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAsset, fetchBalanceSheet, type BalanceSheet } from '../api/assets'
import { today } from '../lib/month'
import { AccountsContext } from '../lib/accounts'
import { TEST_ACCOUNTS } from '../test/accounts'
import AssetsPage from './AssetsPage'

vi.mock('../api/assets', () => ({
  fetchBalanceSheet: vi.fn(),
  createAsset: vi.fn(() => Promise.resolve()),
}))

const sheet: BalanceSheet = {
  items: [
    { id: 1, name: 'Laptop', kind: 'KEEP', purchasePrice: 1500, marketValue: 900, valuedOn: '2020-01-01', note: null },
    { id: 2, name: 'Fahrrad', kind: 'SELLABLE', purchasePrice: null, marketValue: 600, valuedOn: today(), note: null },
  ],
  accountsMonth: '2027-01',
  accounts: { 1: 200, 2: 300, 3: 400, 4: 5500 },
  sellable: 600, keep: 900, debts: 0, reserves: 150, total: 7900, netWorth: 7750, available: 6850,
}

function renderPage(data: BalanceSheet) {
  vi.mocked(fetchBalanceSheet).mockResolvedValue(data)
  render(
    <ThemeProvider>
      <BaseStyles>
        <MemoryRouter>
          <AccountsContext value={{ accounts: TEST_ACCOUNTS, replace: () => {} }}>
            <AssetsPage />
          </AccountsContext>
        </MemoryRouter>
      </BaseStyles>
    </ThemeProvider>,
  )
}

describe('AssetsPage', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows a balanced sheet, the loss in value and outdated prices', async () => {
    renderPage(sheet)
    expect(await screen.findByText('Bilanz')).toBeInTheDocument()
    expect(screen.getAllByText('7.900,00 €')).toHaveLength(2)
    expect(screen.getByText('6.850,00 €')).toBeInTheDocument()
    expect(screen.getByText(/Gekauft für 1\.500,00/)).toHaveTextContent('-600,00 € (-40 %) seit Kauf')
    expect(screen.getAllByText('Wert prüfen')).toHaveLength(1)
  })

  it('points to the month plan when balances are missing', async () => {
    renderPage({ ...sheet, accounts: null, accountsMonth: null })
    expect(await screen.findByText(/Kontostände fehlen/)).toBeInTheDocument()
  })

  it('adds a thing that is never sold', async () => {
    renderPage({ ...sheet, items: [] })
    fireEvent.click(await screen.findByRole('button', { name: 'Sachwert hinzufügen: Verkauf nie' }))
    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Laptop' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Kaufpreis' }), { target: { value: '1500' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Marktpreis heute' }), { target: { value: '900' } })
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() =>
      expect(createAsset).toHaveBeenCalledWith({
        name: 'Laptop', kind: 'KEEP', purchasePrice: 1500, marketValue: 900, valuedOn: today(), note: null,
      }),
    )
  })
})
