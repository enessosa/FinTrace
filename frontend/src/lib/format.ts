import { region } from './region'

export function formatMoney(value: number, options: { cents?: boolean } = {}): string {
  if (Number.isNaN(value)) return '–'
  return (options.cents === false ? region().moneyShort : region().money).format(value)
}

/** Kurzform für Achsen, z. B. „1.200.000 €“ → „1,2 Mio. €“. */
export function formatMoneyCompact(value: number): string {
  return region().moneyCompact.format(value)
}

export function formatPercent(value: number): string {
  return `${region().percent.format(value)} %`
}

export function formatYears(years: number): string {
  if (Number.isNaN(years)) return '–'
  return years === 1 ? '1 Jahr' : `${years} Jahre`
}
