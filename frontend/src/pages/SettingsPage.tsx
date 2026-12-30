import { Banner, Button, Checkbox, FormControl, SegmentedControl, Select, Stack, useTheme } from '@primer/react'
import { useState } from 'react'
import { describeError } from '../api/client'
import { fetchNotificationStatus, sendTestNotification, type Settings } from '../api/settings'
import AccountsBox from '../components/AccountsBox'
import Box from '../components/Box'
import ErrorBanner from '../components/ErrorBanner'
import PageHead from '../components/PageHead'
import { useSettings } from '../lib/settings'
import { loadTheme, saveTheme, type Theme } from '../lib/theme'
import { useApi } from '../lib/useApi'

const THEMES: { value: Theme; label: string }[] = [
  { value: 'auto', label: 'Wie das Gerät' },
  { value: 'light', label: 'Hell' },
  { value: 'dark', label: 'Dunkel' },
]

const CURRENCIES = { EUR: 'Euro', CHF: 'Schweizer Franken', USD: 'US-Dollar', GBP: 'Britisches Pfund' }
const LOCALES = { 'de-DE': 'Deutschland', 'de-AT': 'Österreich', 'de-CH': 'Schweiz', 'en-GB': 'Großbritannien', 'en-US': 'USA' }
const TIME_ZONES = Object.fromEntries(Intl.supportedValuesOf('timeZone').map((zone) => [zone, zone.replaceAll('_', ' ')]))

type NumberKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings]

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const daysBefore = (n: number) => (n === 0 ? 'am selben Tag' : n === 1 ? '1 Tag vorher' : `${n} Tage vorher`)

function SettingsPage() {
  const { settings, error, update } = useSettings()
  const status = useApi(fetchNotificationStatus)

  const select = (key: NumberKey, label: string, options: number[], format: (n: number) => string, caption?: string) => (
    <FormControl>
      <FormControl.Label>{label}</FormControl.Label>
      <Select value={String(settings[key])} onChange={(e) => update({ [key]: Number(e.target.value) })}>
        {[...new Set([...options, settings[key]])]
          .sort((a, b) => a - b)
          .map((n) => (
            <Select.Option key={n} value={String(n)}>
              {format(n)}
            </Select.Option>
          ))}
      </Select>
      {caption && <FormControl.Caption>{caption}</FormControl.Caption>}
    </FormControl>
  )

  const choice = (key: 'currency' | 'locale' | 'timeZone', label: string, options: Record<string, string>, caption?: string) => (
    <FormControl>
      <FormControl.Label>{label}</FormControl.Label>
      <Select value={settings[key]} onChange={(e) => update({ [key]: e.target.value })}>
        {Object.entries({ [settings[key]]: settings[key], ...options }).map(([value, text]) => (
          <Select.Option key={value} value={value}>
            {text}
          </Select.Option>
        ))}
      </Select>
      {caption && <FormControl.Caption>{caption}</FormControl.Caption>}
    </FormControl>
  )

  return (
    <>
      <PageHead title="Einstellungen" description="Änderungen werden sofort gespeichert, nur Konten speicherst du zusammen." />
      <ErrorBanner error={error ?? status.error} />

      <div className="grid grid--two">
        <Box title="Benachrichtigungen" padded>
          <Stack gap="normal">
            {status.data?.enabled === false && (
              <Banner variant="warning" title="Aus" hideTitle description="Auf dem Server ist kein ntfy eingerichtet, es kommen keine Nachrichten." />
            )}
            <FormControl>
              <Checkbox checked={settings.debitReminder} onChange={(e) => update({ debitReminder: e.target.checked })} />
              <FormControl.Label>Vor Abbuchungen ans Überweisen erinnern</FormControl.Label>
              <FormControl.Caption>Für Rückstellungen mit Abbuchungstag oder genauem Datum.</FormControl.Caption>
            </FormControl>
            {settings.debitReminder && select('debitDaysBefore', 'Wann', [0, 1, 2, 3, 5, 7], daysBefore)}
            <FormControl>
              <Checkbox checked={settings.balanceReminder} onChange={(e) => update({ balanceReminder: e.target.checked })} />
              <FormControl.Label>Am Monatsende ans Eintragen der Kontostände erinnern</FormControl.Label>
              <FormControl.Caption>Nur, wenn sie für den nächsten Monat noch fehlen.</FormControl.Caption>
            </FormControl>
            {settings.balanceReminder &&
              select('balanceDaysBefore', 'Tag', [0, 1, 2, 3, 5], (n) => (n === 0 ? 'letzter Tag des Monats' : `${daysBefore(n).replace('vorher', 'vor dem letzten')}`))}
            {select('reminderHour', 'Uhrzeit', range(6, 20), (n) => `ab ${n} Uhr`)}
            {status.data?.enabled && <TestButton />}
          </Stack>
        </Box>

        <div>
          <Box title="Planung" padded>
            <Stack gap="normal">
              {select('planningDay', 'Nächsten Monat planen', range(1, 31), (n) => `ab dem ${n}.`, 'Ab diesem Tag öffnen Übersicht und Monatsplan den nächsten Monat.')}
              {select('dueSoonDays', 'Fälliges unter „Zu tun“ zeigen', [3, 7, 14, 21, 30], daysBefore)}
              {select('staleMonths', 'Marktpreise prüfen', [3, 6, 12, 24], (n) => `nach ${n} Monaten`)}
            </Stack>
          </Box>
          <Box title="Region" padded>
            <Stack gap="normal">
              {choice('currency', 'Währung', CURRENCIES, 'Beträge werden nicht umgerechnet.')}
              {choice('locale', 'Zahlen und Datum', LOCALES)}
              {choice('timeZone', 'Zeitzone', TIME_ZONES)}
            </Stack>
          </Box>
          <Box title="Darstellung" padded>
            <ThemeControl />
          </Box>
        </div>
      </div>
      <div style={{ marginTop: 'var(--base-size-16)' }}>
        <AccountsBox />
      </div>
    </>
  )
}

function TestButton() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState<unknown>(null)

  async function send() {
    setState('sending')
    setError(null)
    try {
      await sendTestNotification()
      setState('sent')
    } catch (err) {
      setError(err)
      setState('idle')
    }
  }

  return (
    <div>
      <Button onClick={send} loading={state === 'sending'}>
        Testnachricht senden
      </Button>
      <p className={`small ${error ? 'text-danger' : 'muted'}`} style={{ marginBottom: 0 }} role="status">
        {error ? describeError(error) : state === 'sent' && 'Verschickt. Sie sollte gleich auf deinem Handy sein.'}
      </p>
    </div>
  )
}

function ThemeControl() {
  const { setColorMode } = useTheme()
  const [theme, setTheme] = useState(loadTheme)

  function change(next: Theme) {
    setTheme(next)
    saveTheme(next)
    setColorMode(next)
  }

  return (
    <>
      <SegmentedControl aria-label="Farbschema">
        {THEMES.map((t) => (
          <SegmentedControl.Button key={t.value} selected={theme === t.value} onClick={() => change(t.value)}>
            {t.label}
          </SegmentedControl.Button>
        ))}
      </SegmentedControl>
      <p className="small muted" style={{ marginBottom: 0 }}>
        Gilt nur für dieses Gerät.
      </p>
    </>
  )
}

export default SettingsPage
