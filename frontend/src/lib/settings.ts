import { createContext, useContext } from 'react'
import { DEFAULT_SETTINGS, type Settings } from '../api/settings'

interface SettingsState {
  settings: Settings
  error: unknown
  /** Speichert sofort. Klappt das nicht, gilt wieder der alte Stand und `error` ist gesetzt. */
  update: (change: Partial<Settings>) => Promise<void>
}

export const SettingsContext = createContext<SettingsState>({ settings: DEFAULT_SETTINGS, error: null, update: async () => {} })

export const useSettings = () => useContext(SettingsContext)
