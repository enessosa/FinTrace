import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { SimulationResult, YearPoint } from '../api/investment'
import { formatMoney, formatMoneyCompact } from '../lib/format'

interface TooltipProps {
  active?: boolean
  payload?: { payload: YearPoint }[]
}

function SimulationTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  const rows: [string, number, string][] = [
    ['Erwartet', p.expected, 'var(--series-1)'],
    ['Inflationsbereinigt', p.expectedReal, 'var(--series-2)'],
    ['Bandbreite oben (P90)', p.p90, 'transparent'],
    ['Bandbreite unten (P10)', p.p10, 'transparent'],
    ['Eingezahlt', p.deposits, 'var(--fgColor-muted)'],
  ]
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__title">Jahr {p.year}</div>
      {rows.map(([label, value, color]) => (
        <div className="chart-tooltip__row" key={label}>
          <span>
            <span className="legend__line" style={{ background: color }} />
            {label}
          </span>
          <strong className="num">{formatMoney(value, { cents: false })}</strong>
        </div>
      ))}
    </div>
  )
}

/** Vermögensverlauf: erwarteter Wert, P10–P90-Band, Einzahlungen und Phasenwechsel. */
function SimulationChart({ result }: { result: SimulationResult }) {
  return (
    <>
      <div className="chart" role="img" aria-label="Simulierter Vermögensverlauf über die Jahre">
        <ResponsiveContainer>
          <ComposedChart data={result.points} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
            <CartesianGrid stroke="var(--borderColor-muted)" vertical={false} />
            <XAxis
              dataKey="year"
              tickLine={false}
              axisLine={{ stroke: 'var(--borderColor-default)' }}
              tick={{ fill: 'var(--fgColor-muted)', fontSize: 12 }}
              tickFormatter={(year: number) => `${year} J.`}
            />
            <YAxis
              width={72}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--fgColor-muted)', fontSize: 12 }}
              tickFormatter={formatMoneyCompact}
            />
            <Area
              type="monotone"
              dataKey={(p: YearPoint) => [p.p10, p.p90]}
              name="Bandbreite P10–P90"
              stroke="none"
              fill="var(--series-1)"
              fillOpacity={0.15}
              isAnimationActive={false}
              activeDot={false}
            />
            <Line
              type="monotone"
              dataKey="deposits"
              name="Eingezahlt"
              stroke="var(--fgColor-muted)"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="expectedReal"
              name="Inflationsbereinigt"
              stroke="var(--series-2)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: 'var(--bgColor-default)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="expected"
              name="Erwartet"
              stroke="var(--series-1)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: 'var(--bgColor-default)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
            {result.phaseBoundaries.map((year, i) => (
              <ReferenceLine
                key={year}
                x={year}
                stroke="var(--borderColor-emphasis)"
                strokeDasharray="2 3"
                label={{ value: `Phase ${i + 2}`, position: 'insideTopLeft', fill: 'var(--fgColor-muted)', fontSize: 11 }}
              />
            ))}
            <Tooltip content={<SimulationTooltip />} cursor={{ stroke: 'var(--borderColor-emphasis)' }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="legend" aria-hidden>
        <span>
          <span className="legend__line" style={{ background: 'var(--series-1)' }} /> Erwartet
        </span>
        <span>
          <span className="swatch" style={{ background: 'var(--series-1)', opacity: 0.25 }} /> Bandbreite (10–90 %)
        </span>
        <span>
          <span className="legend__line" style={{ background: 'var(--series-2)' }} /> Inflationsbereinigt
        </span>
        <span style={{ color: 'var(--fgColor-muted)' }}>
          <span className="legend__line legend__line--dashed" /> Eingezahlt
        </span>
      </div>
    </>
  )
}

export default SimulationChart
