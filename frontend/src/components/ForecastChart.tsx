import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Account } from '../api/accounts'
import { totalWealth, type MonthPlan } from '../api/months'
import { shownAccounts, useAccounts } from '../lib/accounts'
import { formatMoney } from '../lib/format'
import { formatMonth, formatMonthShort } from '../lib/month'

interface Series {
  label: string
  color: string
  dashed?: boolean
  value: (plan: MonthPlan) => number
}

const TOTAL: Series = { label: 'Gesamtvermögen', color: 'var(--fgColor-default)', value: totalWealth }

/** Schwankende Konten bekommen mit Sparplan zwei Linien: nur Einzahlungen und mit erwarteter Rendite. */
function seriesFor(accounts: Account[], plan?: MonthPlan): Series[] {
  const lines = accounts.flatMap(({ id, name, color }): Series[] =>
    plan?.expected[id] === undefined
      ? [{ label: name, color, value: (p) => p.target[id] ?? 0 }]
      : [
          { label: `${name} eingezahlt`, color, dashed: true, value: (p) => p.target[id] ?? 0 },
          { label: `${name}, erwarteter Wert`, color, value: (p) => p.expected[id] ?? p.target[id] ?? 0 },
        ],
  )
  return [...lines, TOTAL]
}

function LineKey({ color, dashed }: Series) {
  return <span className={`legend__line${dashed ? ' legend__line--dashed' : ''}`} style={dashed ? { color } : { background: color }} />
}

interface TooltipProps {
  active?: boolean
  payload?: { payload: MonthPlan }[]
  series: Series[]
}

function ForecastTooltip({ active, payload, series }: TooltipProps) {
  if (!active || !payload?.length) return null
  const plan = payload[0].payload
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__title">Anfang {formatMonth(plan.month)}</div>
      {series.map((line) => (
        <div className="chart-tooltip__row" key={line.label}>
          <span>
            <LineKey {...line} />
            {line.label}
          </span>
          <strong className="num">{formatMoney(line.value(plan))}</strong>
        </div>
      ))}
    </div>
  )
}

/** Erwartete Kontostände am Anfang jedes Monats. */
function ForecastChart({ plans }: { plans: MonthPlan[] }) {
  // Bei langen Zeiträumen lägen die Punkte dicht an dicht.
  const dots = plans.length <= 13
  const { accounts } = useAccounts()
  const series = seriesFor(shownAccounts(accounts, ...plans.slice(0, 1).map((p) => p.target)), plans[0])
  return (
    <>
      <div className="chart" role="img" aria-label="Erwartete Kontostände je Monat, Werte in der Tabelle darunter">
        <ResponsiveContainer>
          <LineChart data={plans} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--borderColor-muted)" vertical={false} />
            <XAxis
              dataKey="month"
              tickLine={false}
              axisLine={{ stroke: 'var(--borderColor-default)' }}
              tick={{ fill: 'var(--fgColor-muted)', fontSize: 12 }}
              tickFormatter={formatMonthShort}
              padding={{ left: 16, right: 16 }}
              minTickGap={16}
            />
            <YAxis
              width={68}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--fgColor-muted)', fontSize: 12 }}
              tickFormatter={(value: number) => formatMoney(value, { cents: false })}
            />
            <Tooltip content={<ForecastTooltip series={series} />} cursor={{ stroke: 'var(--borderColor-emphasis)' }} />
            {series.map((line) => (
              <Line
                key={line.label}
                type="linear"
                dataKey={line.value}
                name={line.label}
                stroke={line.color}
                strokeWidth={2}
                strokeDasharray={line.dashed ? '4 3' : undefined}
                dot={dots && !line.dashed && { r: 4, fill: line.color, stroke: 'var(--bgColor-default)', strokeWidth: 2 }}
                activeDot={{ r: 5, fill: line.color, stroke: 'var(--bgColor-default)', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="legend" aria-hidden>
        {series.map((line) => (
          <span key={line.label}>
            <LineKey {...line} /> {line.label}
          </span>
        ))}
      </div>
    </>
  )
}

export default ForecastChart
