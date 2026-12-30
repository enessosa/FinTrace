import { BaseStyles, ThemeProvider } from '@primer/react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEtf, deletePlan, fetchEtfs, fetchPlans, type InvestmentPlan } from '../api/investment'
import { DEFAULT_DRAFT } from '../lib/plan'
import InvestmentPage from './InvestmentPage'

vi.mock('../api/investment', () => ({
  fetchEtfs: vi.fn(() => Promise.resolve([])),
  fetchPlans: vi.fn(),
  simulate: vi.fn(() => new Promise(() => {})),
  createEtf: vi.fn(() => Promise.resolve()),
  createPlan: vi.fn(),
  updatePlan: vi.fn(),
  deletePlan: vi.fn(() => Promise.resolve()),
}))

const older: InvestmentPlan = { ...DEFAULT_DRAFT, id: 1, name: 'Alt', createdAt: '2026-01-01T10:00:00Z', updatedAt: '2026-01-01T10:00:00Z' }
const newer: InvestmentPlan = { ...DEFAULT_DRAFT, id: 2, name: 'Neu angelegt', createdAt: '2026-06-01T10:00:00Z', updatedAt: '2026-06-01T10:00:00Z' }

const select = () => screen.getByRole('combobox', { name: 'Gespeicherter Plan' })
const nameInput = () => screen.getByRole('textbox', { name: /^Name/ })

function renderPage() {
  render(
    <ThemeProvider>
      <BaseStyles>
        <InvestmentPage />
      </BaseStyles>
    </ThemeProvider>,
  )
}

describe('InvestmentPage', () => {
  beforeEach(() => {
    vi.mocked(fetchEtfs).mockClear()
    vi.mocked(fetchPlans).mockReset().mockResolvedValue([older, newer])
  })

  it('opens the newest plan by default', async () => {
    renderPage()
    await waitFor(() => expect(select()).toHaveValue('2'))
    expect(nameInput()).toHaveValue('Neu angelegt')
  })

  it('starts with a new plan if none is saved', async () => {
    vi.mocked(fetchPlans).mockResolvedValue([])
    renderPage()
    await act(async () => {})
    expect(select()).toHaveValue('')
    expect(nameInput()).toHaveValue(DEFAULT_DRAFT.name)
  })

  it('adds an own ETF to the catalog', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Eigener ETF' }))
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByRole('textbox', { name: /^ISIN/ }), { target: { value: 'xx0000000001' } })
    fireEvent.change(dialog.getByRole('textbox', { name: /^Name/ }), { target: { value: 'Eigener' } })
    fireEvent.change(dialog.getByRole('textbox', { name: /^Index/ }), { target: { value: 'Test' } })
    fireEvent.change(dialog.getByRole('textbox', { name: /^Anlageklasse/ }), { target: { value: 'Aktien' } })
    fireEvent.change(dialog.getByRole('textbox', { name: 'Rendite-Annahme' }), { target: { value: '5,5' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Speichern' }))
    await waitFor(() =>
      expect(createEtf).toHaveBeenCalledWith({ isin: 'XX0000000001', name: 'Eigener', index: 'Test', assetClass: 'Aktien', ter: 0.2, expectedReturn: 5.5, volatility: 15 }),
    )
    await waitFor(() => expect(fetchEtfs).toHaveBeenCalledTimes(2))
  })

  it('keeps input made while the plans are still loading', async () => {
    let resolve: (plans: InvestmentPlan[]) => void = () => {}
    vi.mocked(fetchPlans).mockReturnValue(new Promise((r) => { resolve = r }))
    renderPage()
    fireEvent.change(nameInput(), { target: { value: 'Entwurf' } })
    await act(async () => resolve([older, newer]))
    expect(screen.getByRole('option', { name: 'Alt' })).toBeInTheDocument()
    expect(select()).toHaveValue('')
    expect(nameInput()).toHaveValue('Entwurf')
  })

  it('does not jump back to the newest plan after "Neu" or after deleting', async () => {
    renderPage()
    await waitFor(() => expect(select()).toHaveValue('2'))
    fireEvent.click(screen.getByRole('button', { name: 'Neu' }))
    expect(select()).toHaveValue('')

    fireEvent.change(select(), { target: { value: '2' } })
    vi.mocked(fetchPlans).mockResolvedValue([older])
    fireEvent.click(screen.getByRole('button', { name: 'Löschen' }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(Array.from(dialog.querySelectorAll('button')).find((b) => b.textContent === 'Löschen')!)
    await waitFor(() => expect(deletePlan).toHaveBeenCalledWith(2))
    await waitFor(() => expect(screen.queryByRole('option', { name: 'Neu angelegt' })).not.toBeInTheDocument())
    expect(select()).toHaveValue('')
  })
})
