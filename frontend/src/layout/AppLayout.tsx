import { CalendarIcon, CreditCardIcon, GraphIcon, HomeIcon, ListUnorderedIcon, PackageIcon, PulseIcon } from '@primer/octicons-react'
import { UnderlineNav } from '@primer/react'
import { Link, Outlet, useLocation } from 'react-router'

const NAV = [
  { to: '/', label: 'Übersicht', icon: HomeIcon },
  { to: '/monat', label: 'Monatsplan', icon: CalendarIcon },
  { to: '/budget', label: 'Monatsbudget', icon: ListUnorderedIcon },
  { to: '/sparplan', label: 'Sparplan', icon: GraphIcon },
  { to: '/abos', label: 'Abos', icon: CreditCardIcon },
  { to: '/werte', label: 'Wertaufnahme', icon: PackageIcon },
] as const

function AppLayout() {
  const { pathname } = useLocation()
  const current = NAV.find((item) => item.to === pathname)

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__bar">
          <Link to="/" className="app-header__logo" aria-label="FinTrace Startseite">
            <PulseIcon size={24} />
          </Link>
          <nav className="app-header__crumbs" aria-label="Pfad">
            <Link to="/"><strong>FinTrace</strong></Link>
            {current && current.to !== '/' && <span className="muted"> / {current.label}</span>}
          </nav>
        </div>
        <div className="app-header__nav">
          <UnderlineNav aria-label="Hauptnavigation">
            {NAV.map((item) => (
              <UnderlineNav.Item
                key={item.to}
                as={Link}
                to={item.to}
                leadingVisual={<item.icon />}
                aria-current={pathname === item.to ? 'page' : undefined}
              >
                {item.label}
              </UnderlineNav.Item>
            ))}
          </UnderlineNav>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
      <footer className="app-footer">
        FinTrace · Planungswerkzeug, keine Anlageberatung. Simulationen beruhen auf vereinfachten Annahmen.
      </footer>
    </div>
  )
}

export default AppLayout
