import { CreditCardIcon, GraphIcon, ListUnorderedIcon } from '@primer/octicons-react'
import { Label } from '@primer/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { fetchBudgetSummary } from '../api/budget'
import { fetchPlans, fetchPlanSimulation, type SimulationResult } from '../api/investment'
import { fetchSubscriptionSummary } from '../api/subscriptions'
import Box from '../components/Box'
import CategoryBars from '../components/CategoryBars'
import ErrorBanner from '../components/ErrorBanner'
import PageHead from '../components/PageHead'
import StatCard from '../components/StatCard'
import { formatEuro, formatPercent } from '../lib/format'
import { useApi } from '../lib/useApi'

function OverviewPage() {
  const budget = useApi(fetchBudgetSummary)
  const subs = useApi(fetchSubscriptionSummary)
  const plans = useApi(fetchPlans)
  const [results, setResults] = useState<Record<number, SimulationResult>>({})

  useEffect(() => {
    if (!plans.data) return
    let active = true
    Promise.all(plans.data.map((p) => fetchPlanSimulation(p.id).then((r) => [p.id, r] as const))).then(
      (entries) => active && setResults(Object.fromEntries(entries)),
      () => undefined,
    )
    return () => {
      active = false
    }
  }, [plans.data])

  const b = budget.data
  const s = subs.data

  return (
    <>
      <PageHead title="Übersicht" description="Dein Finanzplan auf einen Blick." />
      <ErrorBanner error={budget.error ?? subs.error ?? plans.error} />

      <div className="grid grid--stats">
        <StatCard label="Einnahmen / Monat" value={b ? formatEuro(b.totalIncome) : '–'} />
        <StatCard label="Geplante Ausgaben / Monat" value={b ? formatEuro(b.totalExpenses) : '–'} />
        <StatCard
          label="Noch frei / Monat"
          value={b ? formatEuro(b.remaining) : '–'}
          tone={b && b.remaining < 0 ? 'danger' : 'success'}
        />
        <StatCard label="Abos / Jahr" value={s ? formatEuro(s.yearlyTotal) : '–'} hint={s ? `${s.activeCount} aktive Abos` : undefined} />
      </div>

      <div className="grid grid--two">
        <Link to="/budget" className="link-card">
          <Box title={<><ListUnorderedIcon /> Monatsbudget</>} padded>
            {b && b.totalExpenses > 0 ? (
              <>
                <CategoryBars
                  data={b.categories
                    .filter((c) => c.amount > 0)
                    .map((c) => ({ key: c.name, label: c.name, value: c.amount, color: c.color, share: c.share }))}
                />
                <p className="small muted" style={{ marginBottom: 0 }}>
                  Sparquote {formatPercent(b.savingsRate)} · {formatPercent(b.plannedShare)} der Einnahmen verplant
                </p>
              </>
            ) : (
              <span className="muted">Noch kein Budget geplant →</span>
            )}
          </Box>
        </Link>

        <div>
          <Link to="/sparplan" className="link-card">
            <Box title={<><GraphIcon /> Sparpläne</>}>
              {(plans.data ?? []).length === 0 ? (
                <div className="box__empty">Noch kein Sparplan gespeichert →</div>
              ) : (
                plans.data!.map((p) => {
                  const r = results[p.id]
                  return (
                    <div className="box__row" key={p.id}>
                      <span className="grow">
                        <strong>{p.name}</strong>
                        <div className="small muted">
                          {p.phases.map((ph) => `${formatEuro(ph.monthlyAmount, { cents: false })} × ${ph.years} J.`).join(' → ')}
                        </div>
                      </span>
                      {r && (
                        <span className="num" style={{ textAlign: 'right' }}>
                          {formatEuro(r.finalExpected, { cents: false })}
                          <div className="small muted">nach {r.totalYears} Jahren</div>
                        </span>
                      )}
                    </div>
                  )
                })
              )}
            </Box>
          </Link>
          <Link to="/abos" className="link-card">
            <Box title={<><CreditCardIcon /> Abos</>}>
              {s && s.activeCount > 0 ? (
                <>
                  <div className="box__row">
                    <span className="grow">Pro Monat</span>
                    <strong className="num">{formatEuro(s.monthlyTotal)}</strong>
                  </div>
                  <div className="box__row">
                    <span className="grow">Pro Jahr</span>
                    <strong className="num">{formatEuro(s.yearlyTotal)}</strong>
                  </div>
                  {s.mostExpensive && (
                    <div className="box__row">
                      <span className="grow">
                        Teuerstes: {s.mostExpensive.name} <Label variant="secondary">{formatEuro(s.mostExpensive.yearlyCost)}/Jahr</Label>
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="box__empty">Noch keine Abos erfasst →</div>
              )}
            </Box>
          </Link>
        </div>
      </div>
    </>
  )
}

export default OverviewPage
