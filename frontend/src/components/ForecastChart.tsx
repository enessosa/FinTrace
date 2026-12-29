import { Bar, BarChart, BarStack, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthPlan } from '../api/months'
import { formatEuro } from '../lib/format'
import { formatMonth, formatMonthShort } from '../lib/month'

type SeriesKey = 'mainFromIncome' | 'incomeLeft' | 'reserves' | 'savings' | 'investment'

/** Reihenfolge = Stapel von unten nach oben. */
const SERIES: { key: SeriesKey; label: string; color: string }[] = [
  { key: 'mainFromIncome', label: 'Main', color: 'var(--series-1)' },
  { key: 'incomeLeft', label: 'Noch zu verteilen', color: 'var(--series-2)' },
  { key: 'reserves', label: 'Rückstellungen', color: 'var(--series-3)' },
  { key: 'savings', label: 'Sparkonto', color: 'var(--series-4)' },
  { key: 'investment', label: 'Depot', color: 'var(--series-5)' },
]

interface TooltipProps {
  active?: boolean
  payload?: { payload: MonthPlan }[]
}

function ForecastTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null
  const plan = payload[0].payload
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__title">{formatMonth(plan.month)}</div>
      {SERIES.toReversed().map((s) => (
        <div className="chart-tooltip__row" key={s.key}>
          <span>
            <span className="swatch" style={{ background: s.color }} />
            {s.label}
          </span>
          <strong className="num">{formatEuro(plan[s.key])}</strong>
        </div>
      ))}
      <div className="chart-tooltip__row">
        <span>Einnahmen</span>
        <strong className="num">{formatEuro(plan.income + plan.extraIncome)}</strong>
      </div>
    </div>
  )
}

/** Verteilung der Einnahmen je Monat. Reichen sie nicht, zeigt „Noch zu verteilen“ unter die Nulllinie. */
function ForecastChart({ plans }: { plans: MonthPlan[] }) {
  return (
    <>
      <div className="chart chart--small" role="img" aria-label="Verteilung der Einnahmen auf die Konten je Monat, Werte in der Tabelle darunter">
        <ResponsiveContainer>
          <BarChart data={plans} stackOffset="sign" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--borderColor-muted)" vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--fgColor-muted)', fontSize: 12 }}
              tickFormatter={formatMonthShort}
            />
            <YAxis
              width={64}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--fgColor-muted)', fontSize: 12 }}
              tickFormatter={(value: number) => formatEuro(value, { cents: false })}
            />
            <Tooltip content={<ForecastTooltip />} cursor={{ fill: 'var(--bgColor-neutral-muted)' }} />
            <BarStack radius={[4, 4, 0, 0]}>
              {SERIES.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  name={s.label}
                  fill={s.color}
                  stroke="var(--bgColor-default)"
                  strokeWidth={2}
                  maxBarSize={24}
                  isAnimationActive={false}
                />
              ))}
            </BarStack>
            <ReferenceLine y={0} stroke="var(--borderColor-default)" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="legend" aria-hidden>
        {SERIES.map((s) => (
          <span key={s.key}>
            <span className="swatch" style={{ background: s.color }} /> {s.label}
          </span>
        ))}
      </div>
    </>
  )
}

export default ForecastChart
