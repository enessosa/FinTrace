import { BaseStyles, ThemeProvider } from '@primer/react'
import { BrowserRouter, Route, Routes } from 'react-router'
import AppLayout from './layout/AppLayout'
import { loadTheme } from './lib/theme'
import AssetsPage from './pages/AssetsPage'
import BudgetPage from './pages/BudgetPage'
import InvestmentPage from './pages/InvestmentPage'
import MonthPage from './pages/MonthPage'
import NotFoundPage from './pages/NotFoundPage'
import OverviewPage from './pages/OverviewPage'
import SettingsPage from './pages/SettingsPage'
import SubscriptionsPage from './pages/SubscriptionsPage'

function App() {
  return (
    <ThemeProvider colorMode={loadTheme()}>
      <BaseStyles>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/monat" element={<MonthPage />} />
              <Route path="/budget" element={<BudgetPage />} />
              <Route path="/sparplan" element={<InvestmentPage />} />
              <Route path="/abos" element={<SubscriptionsPage />} />
              <Route path="/werte" element={<AssetsPage />} />
              <Route path="/einstellungen" element={<SettingsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </BaseStyles>
    </ThemeProvider>
  )
}

export default App
