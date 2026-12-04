import type { Icon } from '@primer/octicons-react'
import type { ReactNode } from 'react'

interface StatCardProps {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: Icon
  tone?: 'default' | 'success' | 'danger'
}

function StatCard({ label, value, hint, icon: IconComponent, tone = 'default' }: StatCardProps) {
  return (
    <div className={`stat${tone === 'default' ? '' : ` stat--${tone}`}`}>
      <div className="stat__label">
        {IconComponent && <IconComponent size={16} />}
        {label}
      </div>
      <div className="stat__value">{value}</div>
      {hint && <div className="stat__hint">{hint}</div>}
    </div>
  )
}

export default StatCard
