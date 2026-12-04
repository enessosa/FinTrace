import type { ReactNode } from 'react'

interface PageHeadProps {
  title: string
  description?: ReactNode
  actions?: ReactNode
}

function PageHead({ title, description, actions }: PageHeadProps) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div>{actions}</div>}
    </div>
  )
}

export default PageHead
