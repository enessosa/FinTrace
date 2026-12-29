import { BaseStyles, ThemeProvider } from '@primer/react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, fetchNotificationStatus, saveSettings, sendTestNotification } from '../api/settings'
import SettingsProvider from '../components/SettingsProvider'
import SettingsPage from './SettingsPage'

vi.mock('../api/settings', async (original) => {
  const actual = await original<typeof import('../api/settings')>()
  return {
    ...actual,
    fetchSettings: vi.fn(() => Promise.resolve(actual.DEFAULT_SETTINGS)),
    saveSettings: vi.fn(() => Promise.resolve()),
    fetchNotificationStatus: vi.fn(() => Promise.resolve({ enabled: true })),
    sendTestNotification: vi.fn(() => Promise.resolve()),
  }
})

const renderPage = () =>
  render(
    <ThemeProvider>
      <BaseStyles>
        <SettingsProvider>
          <SettingsPage />
        </SettingsProvider>
      </BaseStyles>
    </ThemeProvider>,
  )

describe('SettingsPage', () => {
  beforeEach(() => vi.clearAllMocks())
  afterEach(() => localStorage.clear())

  it('saves every change at once', async () => {
    renderPage()
    fireEvent.change(await screen.findByLabelText('Wann'), { target: { value: '3' } })
    expect(saveSettings).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, debitDaysBefore: 3 })
    fireEvent.click(screen.getByLabelText('Vor Abbuchungen ans Überweisen erinnern'))
    expect(saveSettings).toHaveBeenLastCalledWith({ ...DEFAULT_SETTINGS, debitDaysBefore: 3, debitReminder: false })
    await waitFor(() => expect(screen.queryByLabelText('Wann')).not.toBeInTheDocument())
  })

  it('goes back to the old value when saving fails', async () => {
    vi.mocked(saveSettings).mockRejectedValueOnce(new Error('kaputt'))
    renderPage()
    fireEvent.change(await screen.findByLabelText('Nächsten Monat planen'), { target: { value: '25' } })
    expect(await screen.findByText(/kaputt/)).toBeInTheDocument()
    expect(screen.getByLabelText('Nächsten Monat planen')).toHaveValue('20')
  })

  it('sends a test message, but only with ntfy', async () => {
    const { unmount } = renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Testnachricht senden' }))
    expect(await screen.findByText(/Verschickt/)).toBeInTheDocument()
    expect(sendTestNotification).toHaveBeenCalledOnce()
    unmount()
    vi.mocked(fetchNotificationStatus).mockResolvedValueOnce({ enabled: false })
    renderPage()
    expect(await screen.findByText(/kein ntfy eingerichtet/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Testnachricht senden' })).not.toBeInTheDocument()
  })

  it('remembers the theme on this device', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Dunkel' }))
    expect(localStorage.getItem('fintrace-theme')).toBe('dark')
    expect(document.documentElement.dataset.colorMode).toBe('dark')
  })
})
