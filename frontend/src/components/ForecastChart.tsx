import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthPlan } from '../api/months'
import { formatEuro } from '../lib/format'
import { formatMonth, formatMonthShort } from '../lib/month'

const SERIES = [
  { key: 'mainTarget', label: 'Main', color: 'var(--series-1)' },
  { key: 'reservesNeeded', label: 'Rückstellungen', color: 'var(--series-3)' },
] as const

interface TooltipProps {
  active?: boolean
  payload?: { payload: MonthPlan }[]
}

function ForecastTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null
  const plan = payload[0].payload
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__title">Muss im {formatMonth(plan.month)} drauf sein</div>
      {SERIES.map((s) => (
        <div className="chart-tooltip__row" key={s.key}>
          <span>
            <span className="swatch" style={{ background: s.color }} />
            {s.label}
          </span>
          <strong className="num">{formatEuro(plan[s.key])}</strong>
        </div>
      ))}
    </div>
  )
}

/** Soll-Stände der Konten mit Bedarf. Sparkonto und Depot haben keinen und würden den Maßstab sprengen. */
function ForecastChart({ plans }: { plans: MonthPlan[] }) {
  return (
    <>
      <div className="chart chart--small" role="img" aria-label="Soll-Stände von Main und Rückstellungen je Monat, Werte in der Tabelle darunter">
        <ResponsiveContainer>
          <BarChart data={plans} barGap={2} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--borderColor-muted)" vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={{ stroke: 'var(--borderColor-default)' }}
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
            {SERIES.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            ))}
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
