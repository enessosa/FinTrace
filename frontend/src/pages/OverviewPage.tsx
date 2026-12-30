import { AlertIcon, CheckCircleIcon, ChevronRightIcon } from '@primer/octicons-react'
import { useCallback } from 'react'
import { Link } from 'react-router'
import { fetchBalanceSheet } from '../api/assets'
import { fetchBudgetSummary } from '../api/budget'
import { fetchMonthPlans, fetchReserves, totalWealth, type MonthPlan } from '../api/months'
import { fetchSubscriptionSummary } from '../api/subscriptions'
import Box from '../components/Box'
import CategoryBars from '../components/CategoryBars'
import ErrorBanner from '../components/ErrorBanner'
import ForecastChart from '../components/ForecastChart'
import PageHead from '../components/PageHead'
import StatCard from '../components/StatCard'
import { remainderName, shownAccounts, useAccounts } from '../lib/accounts'
import { formatMoney, formatPercent } from '../lib/format'
import { formatMonth, planningMonth } from '../lib/month'
import { useSettings } from '../lib/settings'
import { buildTodos, type Todo } from '../lib/todos'
import { useApi } from '../lib/useApi'

function OverviewPage() {
  const { settings } = useSettings()
  const { accounts } = useAccounts()
  const month = planningMonth(settings.planningDay)
  // ein Jahr, Anfang und Ende mitgezählt
  const fetchYear = useCallback(() => fetchMonthPlans(month, 13), [month])
  const sheet = useApi(fetchBalanceSheet)
  const plans = useApi(fetchYear)
  const reserves = useApi(fetchReserves)
  const budget = useApi(fetchBudgetSummary)
  const subs = useApi(fetchSubscriptionSummary)

  const s = sheet.data
  const b = budget.data
  const plan = plans.data?.[0]
  const forecast = (plans.data ?? []).filter((p) => p.source !== 'UNKNOWN')
  const inOneYear = forecast.at(-1)
  const todos = plan && reserves.data && s ? buildTodos(accounts, plan, reserves.data, s.items, settings) : undefined

  return (
    <>
      <PageHead title="Übersicht" description="Was ansteht und wo du stehst." />
      <ErrorBanner error={sheet.error ?? plans.error ?? reserves.error ?? budget.error ?? subs.error} />

      <div className="grid grid--stats">
        <StatCard
          label="Reinvermögen"
          value={s ? formatMoney(s.netWorth) : '–'}
          hint={<Link to="/werte">Zur Bilanz</Link>}
          tone={s && s.netWorth < 0 ? 'danger' : 'default'}
        />
        <StatCard label="Alle Konten in 1 Jahr" value={inOneYear ? formatMoney(totalWealth(inOneYear), { cents: false }) : '–'} hint="erwartet, ohne Garantie" />
        <StatCard
          label="Noch frei / Monat"
          value={b ? formatMoney(b.remaining) : '–'}
          tone={b && b.remaining < 0 ? 'danger' : 'success'}
          hint={b && (b.remaining < 0 ? 'Du planst mehr aus, als reinkommt' : `bleibt für ${remainderName(accounts)}`)}
        />
        <StatCard
          label="Abos / Monat"
          value={subs.data ? formatMoney(subs.data.monthlyTotal) : '–'}
          hint={subs.data && <Link to="/abos">{subs.data.activeCount === 1 ? '1 aktives Abo' : `${subs.data.activeCount} aktive Abos`}</Link>}
        />
      </div>

      <div className="grid grid--two">
        <div>
          <Box title="Zu tun">{todos && <TodoList todos={todos} />}</Box>
          <Box title="Prognose für 1 Jahr" padded>
            {forecast.length > 0 ? (
              <ForecastChart plans={forecast} />
            ) : (
              plans.data && <Link to="/monat">Trag deine Kontostände ein, dann siehst du hier die Entwicklung.</Link>
            )}
          </Box>
        </div>
        <div>
          {plan && <Accounts plan={plan} />}
          <Box title="Monatsbudget" padded>
            {b && b.totalExpenses > 0 ? (
              <>
                <CategoryBars
                  data={b.categories
                    .filter((c) => c.amount > 0)
                    .map((c) => ({ key: c.name, label: c.name, value: c.amount, color: c.color, share: c.share }))}
                />
                <p className="small muted" style={{ marginBottom: 0 }}>
                  {formatPercent(b.plannedShare)} der Einnahmen verplant · <Link to="/budget">Budget ändern</Link>
                </p>
              </>
            ) : (
              b && <Link to="/budget">Noch kein Budget geplant</Link>
            )}
          </Box>
        </div>
      </div>
    </>
  )
}

function TodoList({ todos }: { todos: Todo[] }) {
  if (todos.length === 0) {
    return (
      <div className="box__row">
        <CheckCircleIcon className="text-success" />
        <span className="grow">Alles erledigt.</span>
      </div>
    )
  }
  return todos.map((t, i) => (
    <div className="box__row" key={`${i}-${t.title}`}>
      {t.urgent && <AlertIcon className="text-danger" aria-label="Dringend" />}
      <span className="grow">
        <Link to={t.to}>{t.title}</Link>
        <div className="small muted">{t.detail}</div>
      </span>
      <ChevronRightIcon className="muted" />
    </div>
  ))
}

/** Soll-Stände wie im Monatsplan. */
function Accounts({ plan }: { plan: MonthPlan }) {
  const { accounts } = useAccounts()
  if (plan.source === 'UNKNOWN') {
    return (
      <Box title="Konten">
        <div className="box__empty">
          Noch keine Kontostände, trag sie im <Link to="/monat">Monatsplan</Link> ein.
        </div>
      </Box>
    )
  }
  return (
    <Box title={`So viel soll Anfang ${formatMonth(plan.month)} drauf sein`}>
      {shownAccounts(accounts, plan.target).map((a) => (
        <div className="box__row" key={a.id}>
          <span className="swatch" style={{ background: a.color }} aria-hidden />
          <span className="grow">{a.name}</span>
          <span className="num">{formatMoney(plan.target[a.id] ?? 0)}</span>
        </div>
      ))}
    </Box>
  )
}

export default OverviewPage
