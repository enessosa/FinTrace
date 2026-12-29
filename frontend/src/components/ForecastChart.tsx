import { Bar, BarChart, BarStack, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthPlan } from '../api/months'
import { formatEuro } from '../lib/format'
import { formatMonth, formatMonthShort } from '../lib/month'

/** Reihenfolge = Stapel von unten nach oben. */
const ACCOUNTS = [
  { key: 'main', label: 'Main', color: 'var(--series-1)' },
  { key: 'reserves', label: 'Rückstellungen', color: 'var(--series-3)' },
  { key: 'savings', label: 'Sparkonto', color: 'var(--series-4)' },
  { key: 'depot', label: 'Depot', color: 'var(--series-5)' },
] as const

interface TooltipProps {
  active?: boolean
  payload?: { payload: MonthPlan }[]
}

function ForecastTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null
  const { month, target } = payload[0].payload
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__title">Anfang {formatMonth(month)}</div>
      {ACCOUNTS.toReversed().map((a) => (
        <div className="chart-tooltip__row" key={a.key}>
          <span>
            <span className="swatch" style={{ background: a.color }} />
            {a.label}
          </span>
          <strong className="num">{formatEuro(target[a.key])}</strong>
        </div>
      ))}
      <div className="chart-tooltip__row">
        <span>Zusammen</span>
        <strong className="num">{formatEuro(ACCOUNTS.reduce((sum, a) => sum + target[a.key], 0))}</strong>
      </div>
    </div>
  )
}

/** Erwartete Kontostände am Anfang jedes Monats. */
function ForecastChart({ plans }: { plans: MonthPlan[] }) {
  return (
    <>
      <div className="chart chart--small" role="img" aria-label="Erwartete Kontostände je Monat, Werte in der Tabelle darunter">
        <ResponsiveContainer>
          <BarChart data={plans} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--borderColor-muted)" vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={{ stroke: 'var(--borderColor-default)' }}
              tick={{ fill: 'var(--fgColor-muted)', fontSize: 12 }}
              tickFormatter={formatMonthShort}
            />
            <YAxis
              width={68}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--fgColor-muted)', fontSize: 12 }}
              tickFormatter={(value: number) => formatEuro(value, { cents: false })}
            />
            <Tooltip content={<ForecastTooltip />} cursor={{ fill: 'var(--bgColor-neutral-muted)' }} />
            <BarStack radius={[4, 4, 0, 0]}>
              {ACCOUNTS.map((a) => (
                <Bar
                  key={a.key}
                  dataKey={(plan: MonthPlan) => plan.target[a.key]}
                  name={a.label}
                  fill={a.color}
                  stroke="var(--bgColor-default)"
                  strokeWidth={2}
                  maxBarSize={24}
                  isAnimationActive={false}
                />
              ))}
            </BarStack>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="legend" aria-hidden>
        {ACCOUNTS.map((a) => (
          <span key={a.key}>
            <span className="swatch" style={{ background: a.color }} /> {a.label}
          </span>
        ))}
      </div>
    </>
  )
}

export default ForecastChart
