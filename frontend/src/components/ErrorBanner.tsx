import { Banner } from '@primer/react'
import { describeError } from '../api/client'

function ErrorBanner({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (error === null || error === undefined) return null
  return (
    <Banner
      variant="critical"
      title="Fehler"
      description={describeError(error)}
      primaryAction={onRetry ? <Banner.PrimaryAction onClick={onRetry}>Erneut versuchen</Banner.PrimaryAction> : undefined}
      style={{ marginBottom: 'var(--base-size-16)' }}
    />
  )
}

export default ErrorBanner
