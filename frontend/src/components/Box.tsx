import type { ReactNode } from 'react'

interface BoxProps {
  title: ReactNode
  actions?: ReactNode
  children: ReactNode
  padded?: boolean
}

/** Umrandeter Kasten mit grauer Kopfzeile, wie Listen auf GitHub. */
function Box({ title, actions, children, padded = false }: BoxProps) {
  return (
    <section className="box">
      <div className="box__header">
        <h2 className="box__title">{title}</h2>
        {actions && <div className="box__actions">{actions}</div>}
      </div>
      {padded ? <div className="box__body">{children}</div> : children}
    </section>
  )
}

export default Box
