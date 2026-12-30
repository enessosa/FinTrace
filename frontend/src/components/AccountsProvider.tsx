import { useMemo, useState, type ReactNode } from 'react'
import { fetchAccounts, type Account } from '../api/accounts'
import { AccountsContext } from '../lib/accounts'
import { useApi } from '../lib/useApi'
import ErrorBanner from './ErrorBanner'
import Loading from './Loading'

/** Lädt die Konten vor den Seiten, fast alle brauchen Namen, Farben und Reihenfolge. */
function AccountsProvider({ children }: { children: ReactNode }) {
  const loaded = useApi(fetchAccounts)
  const [saved, setSaved] = useState<Account[]>()
  const accounts = saved ?? loaded.data
  const state = useMemo(() => accounts && { accounts, replace: setSaved }, [accounts])

  if (state) return <AccountsContext value={state}>{children}</AccountsContext>
  return loaded.error ? <ErrorBanner error={loaded.error} onRetry={loaded.reload} /> : <Loading />
}

export default AccountsProvider
