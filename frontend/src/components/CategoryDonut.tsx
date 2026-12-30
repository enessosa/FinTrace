import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatMoney, formatPercent } from '../lib/format'

export interface DonutDatum {
  key: string
  label: string
  value: number
  color: string
  share: number
}

interface TooltipProps {
  active?: boolean
  payload?: { payload: DonutDatum }[]
}

function DonutTooltip({ active, payload }: TooltipProps) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip__row">
        <span>
          <span className="swatch" style={{ background: d.color }} />
          {d.label}
        </span>
        <strong className="num">{formatMoney(d.value)}</strong>
      </div>
      <div className="muted">{formatPercent(d.share)} der Ausgaben</div>
    </div>
  )
}

/** Anteile der Kategorien als Donut; die Summe steht in der Mitte. */
function CategoryDonut({ data, total }: { data: DonutDatum[]; total: number }) {
  const visible = data.filter((d) => d.value > 0)
  if (visible.length === 0) {
    return <div className="box__empty">Noch keine Ausgaben geplant.</div>
  }
  return (
    <div className="chart chart--small" role="img" aria-label="Ausgaben nach Kategorie als Donut-Diagramm">
      <ResponsiveContainer>
        <PieChart>
          <Pie
            data={visible}
            dataKey="value"
            nameKey="label"
            innerRadius="62%"
            outerRadius="92%"
            startAngle={90}
            endAngle={-270}
            stroke="var(--bgColor-default)"
            strokeWidth={2}
            isAnimationActive={false}
          >
            {visible.map((d) => (
              <Cell key={d.key} fill={d.color} />
            ))}
          </Pie>
          <text x="50%" y="46%" textAnchor="middle" className="donut-center">
            Ausgaben
          </text>
          <text x="50%" y="56%" textAnchor="middle" className="donut-center donut-center--value">
            {formatMoney(total, { cents: false })}
          </text>
          <Tooltip content={<DonutTooltip />} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
}

export default CategoryDonut
