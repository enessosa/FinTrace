import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { totalWealth, type MonthPlan } from '../api/months'
import { formatEuro } from '../lib/format'
import { formatMonth, formatMonthShort } from '../lib/month'

interface Series {
  label: string
  color: string
  dashed?: boolean
  value: (plan: MonthPlan) => number
}

const ACCOUNTS: Series[] = [
  { label: 'Main', color: 'var(--series-1)', value: (p) => p.target.main },
  { label: 'Rückstellungen', color: 'var(--series-3)', value: (p) => p.target.reserves },
  { label: 'Sparkonto', color: 'var(--series-4)', value: (p) => p.target.savings },
]
const DEPOT_COLOR = 'var(--series-5)'
const TOTAL: Series = { label: 'Gesamtvermögen', color: 'var(--fgColor-default)', value: totalWealth }

/** Ohne Sparplan gibt es keine Rendite und damit nur eine Linie fürs Depot. */
function seriesFor(plan?: MonthPlan): Series[] {
  const depot: Series[] =
    plan?.depotValue == null
      ? [{ label: 'Depot', color: DEPOT_COLOR, value: (p) => p.target.depot }]
      : [
          { label: 'Depot eingezahlt', color: DEPOT_COLOR, dashed: true, value: (p) => p.target.depot },
          { label: 'Depotwert', color: DEPOT_COLOR, value: (p) => p.depotValue ?? p.target.depot },
        ]
  return [...ACCOUNTS, ...depot, TOTAL]
}

function LineKey({ color, dashed }: Series) {
  return <span className={`legend__line${dashed ? ' legend__line--dashed' : ''}`} style={dashed ? { color } : { background: color }} />
}

interface TooltipProps {
  active?: boolean
  payload?: { payload: MonthPlan }[]
}

function ForecastTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null
  const plan = payload[0].payload
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__title">Anfang {formatMonth(plan.month)}</div>
      {seriesFor(plan).map((line) => (
        <div className="chart-tooltip__row" key={line.label}>
          <span>
            <LineKey {...line} />
            {line.label}
          </span>
          <strong className="num">{formatEuro(line.value(plan))}</strong>
        </div>
      ))}
    </div>
  )
}

/** Erwartete Kontostände am Anfang jedes Monats. */
function ForecastChart({ plans }: { plans: MonthPlan[] }) {
  // Bei langen Zeiträumen lägen die Punkte dicht an dicht.
  const dots = plans.length <= 13
  const series = seriesFor(plans[0])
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
              tickFormatter={(value: number) => formatEuro(value, { cents: false })}
            />
            <Tooltip content={<ForecastTooltip />} cursor={{ stroke: 'var(--borderColor-emphasis)' }} />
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
