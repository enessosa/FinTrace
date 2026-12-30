import { BaseStyles, ThemeProvider } from '@primer/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchAccounts, saveAccounts } from '../api/accounts'
import { TEST_ACCOUNTS } from '../test/accounts'
import AccountsBox from './AccountsBox'
import AccountsProvider from './AccountsProvider'

vi.mock('../api/accounts', () => ({ fetchAccounts: vi.fn(), saveAccounts: vi.fn() }))

function renderBox() {
  render(
    <ThemeProvider>
      <BaseStyles>
        <AccountsProvider>
          <AccountsBox />
        </AccountsProvider>
      </BaseStyles>
    </ThemeProvider>,
  )
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('AccountsBox', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(fetchAccounts).mockResolvedValue(TEST_ACCOUNTS)
    vi.mocked(saveAccounts).mockImplementation((accounts) => Promise.resolve(accounts))
  })

  it('adds an account that takes over the salary and saves the whole list', async () => {
    renderBox()
    fireEvent.click(await screen.findByRole('button', { name: 'Konto' }))
    fireEvent.change(screen.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Giro' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Regel' }), { target: { value: 'SPENDING' } })
    expect(screen.queryByRole('textbox', { name: 'Zielbetrag' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hier kommt das Gehalt an' }))
    click('Übernehmen')
    click('Giro nach oben')
    expect(saveAccounts).not.toHaveBeenCalled()
    click('Konten speichern')
    await waitFor(() => expect(saveAccounts).toHaveBeenCalledOnce())
    const saved = vi.mocked(saveAccounts).mock.calls[0][0]
    expect(saved.map((a) => a.name)).toEqual(['Main', 'Rückstellungen', 'Sparkonto', 'Giro', 'Depot'])
    expect(saved.filter((a) => a.receivesIncome).map((a) => a.name)).toEqual(['Giro'])
    expect(saved[3].targetAmount).toBeNull()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Konten speichern' })).not.toBeInTheDocument())
  })

  it('keeps the draft when the server rejects it and can discard it', async () => {
    vi.mocked(saveAccounts).mockRejectedValue(new Error('Genau ein aktives Konto muss den Rest bekommen'))
    renderBox()
    fireEvent.click(await screen.findByRole('button', { name: 'Sparkonto löschen' }))
    click('Konten speichern')
    expect(await screen.findByText(/den Rest bekommen/)).toBeInTheDocument()
    expect(screen.queryByText('Sparkonto')).not.toBeInTheDocument()
    click('Verwerfen')
    expect(screen.getByText('Sparkonto')).toBeInTheDocument()
    expect(screen.queryByText(/den Rest bekommen/)).not.toBeInTheDocument()
  })
})
