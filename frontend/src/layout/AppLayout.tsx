import { CalendarIcon, CreditCardIcon, GearIcon, GraphIcon, HomeIcon, ListUnorderedIcon, PackageIcon, PulseIcon } from '@primer/octicons-react'
import { IconButton, UnderlineNav } from '@primer/react'
import { Link, Outlet, useLocation } from 'react-router'
import AccountsProvider from '../components/AccountsProvider'
import SettingsProvider from '../components/SettingsProvider'

const NAV = [
  { to: '/', label: 'Übersicht', icon: HomeIcon },
  { to: '/monat', label: 'Monatsplan', icon: CalendarIcon },
  { to: '/budget', label: 'Monatsbudget', icon: ListUnorderedIcon },
  { to: '/sparplan', label: 'Sparplan', icon: GraphIcon },
  { to: '/abos', label: 'Abos', icon: CreditCardIcon },
  { to: '/werte', label: 'Wertaufnahme', icon: PackageIcon },
] as const

const SETTINGS = { to: '/einstellungen', label: 'Einstellungen' } as const

function AppLayout() {
  const { pathname } = useLocation()
  const current = [...NAV, SETTINGS].find((item) => item.to === pathname)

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
          <IconButton
            as={Link}
            to={SETTINGS.to}
            icon={GearIcon}
            variant="invisible"
            aria-label={SETTINGS.label}
            aria-current={pathname === SETTINGS.to ? 'page' : undefined}
          />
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
        <SettingsProvider>
          <AccountsProvider>
            <Outlet />
          </AccountsProvider>
        </SettingsProvider>
      </main>
      <footer className="app-footer">
        FinTrace · Planungswerkzeug, keine Anlageberatung. Simulationen beruhen auf vereinfachten Annahmen.
      </footer>
    </div>
  )
}

export default AppLayout
