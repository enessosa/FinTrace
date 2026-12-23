const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })
const euroShort = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('de-DE', { notation: 'compact', maximumFractionDigits: 1 })
const percent = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 0 })

export function formatEuro(value: number, options: { cents?: boolean } = {}): string {
  if (Number.isNaN(value)) return '–'
  return (options.cents === false ? euroShort : euro).format(value)
}

/** Kurzform für Achsen, z. B. „250.000 €“ → „250 Tsd. €“. */
export function formatEuroCompact(value: number): string {
  return `${compact.format(value)} €`
}

export function formatPercent(value: number): string {
  return `${percent.format(value)} %`
}

export function formatYears(years: number): string {
  if (Number.isNaN(years)) return '–'
  return years === 1 ? '1 Jahr' : `${years} Jahre`
}
