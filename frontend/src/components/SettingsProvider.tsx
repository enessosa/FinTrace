import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_SETTINGS, fetchSettings, saveSettings, type Settings } from '../api/settings'
import { setRegion } from '../lib/region'
import { SettingsContext } from '../lib/settings'
import Loading from './Loading'

/** Lädt die Einstellungen vor den Seiten, weil z. B. der geplante Monat davon abhängt. */
function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>()
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    const show = (loaded: Settings) => {
      setRegion(loaded)
      setSettings(loaded)
    }
    fetchSettings().then(show, (err: unknown) => {
      setError(err)
      show(DEFAULT_SETTINGS)
    })
  }, [])

  const state = useMemo(
    () =>
      settings && {
        settings,
        error,
        update: async (change: Partial<Settings>) => {
          const next = { ...settings, ...change }
          setRegion(next)
          setSettings(next)
          setError(null)
          try {
            await saveSettings(next)
          } catch (err) {
            setRegion(settings)
            setSettings(settings)
            setError(err)
          }
        },
      },
    [settings, error],
  )

  return state ? <SettingsContext value={state}>{children}</SettingsContext> : <Loading />
}

export default SettingsProvider
