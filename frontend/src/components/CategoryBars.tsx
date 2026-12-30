import { formatMoney, formatPercent } from '../lib/format'

export interface BarDatum {
  key: string
  label: string
  value: number
  color: string
  share?: number
}

/** Horizontale Balken mit Beschriftung und Wert – auch ohne Farben vollständig lesbar. */
function CategoryBars({ data }: { data: BarDatum[] }) {
  const max = Math.max(...data.map((d) => d.value), 0)
  return (
    <div>
      {data.map((d) => (
        <div className="hbar" key={d.key}>
          <span className="small" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="swatch" style={{ background: d.color }} aria-hidden />
            {d.label}
          </span>
          <div className="hbar__track" aria-hidden>
            <div className="hbar__fill" style={{ width: `${max > 0 ? (d.value / max) * 100 : 0}%`, background: d.color }} />
          </div>
          <span className="small num">
            {formatMoney(d.value)}
            {d.share !== undefined && <span className="muted"> · {formatPercent(d.share)}</span>}
          </span>
        </div>
      ))}
    </div>
  )
}

export default CategoryBars
