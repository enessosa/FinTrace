import { useCallback, useEffect, useState } from 'react'

interface ApiState<T> {
  data: T | undefined
  error: unknown
  loading: boolean
}

/**
 * Lädt Daten über eine stabile (modulweite) Funktion. `reload()` lädt neu, die bisherigen Daten
 * bleiben dabei sichtbar.
 */
export function useApi<T>(loader: () => Promise<T>) {
  const [state, setState] = useState<ApiState<T>>({ data: undefined, error: null, loading: true })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let active = true
    loader().then(
      (data) => active && setState({ data, error: null, loading: false }),
      (error: unknown) => active && setState((s) => ({ data: s.data, error, loading: false })),
    )
    return () => {
      active = false
    }
  }, [loader, version])

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }))
    setVersion((v) => v + 1)
  }, [])

  return { ...state, reload }
}
