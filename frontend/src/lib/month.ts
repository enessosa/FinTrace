import { region } from './region'

const pad = (n: number) => String(n).padStart(2, '0')

/** Heutiges Datum in der eingestellten Zeitzone (toISOString wäre UTC und nachts einen Tag zurück). */
export function today(now = new Date()): string {
  const parts = Object.fromEntries(region().isoParts.formatToParts(now).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function addDays(date: string, days: number): string {
  const [year, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(year, m - 1, d + days)).toISOString().slice(0, 10)
}

export function currentMonth(now = new Date()): string {
  return today(now).slice(0, 7)
}

/** Monat, der gerade geplant wird: Ende des Monats kommt das Gehalt für den nächsten. `planningDay` steht in den Einstellungen. */
export function planningMonth(planningDay: number, now = new Date()): string {
  return addMonths(currentMonth(now), Number(today(now).slice(8)) >= planningDay ? 1 : 0)
}

export function addMonths(month: string, delta: number): string {
  const [year, m] = month.split('-').map(Number)
  const index = year * 12 + (m - 1) + delta
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`
}

/** Anzahl Monate von `from` bis `to`, beide mitgezählt. */
export function monthsInclusive(from: string, to: string): number {
  const [y1, m1] = from.split('-').map(Number)
  const [y2, m2] = to.split('-').map(Number)
  return (y2 - y1) * 12 + (m2 - m1) + 1
}

export function formatMonth(month: string): string {
  const [year, m] = month.split('-').map(Number)
  return region().monthLong.format(new Date(year, m - 1, 1))
}

/** Kurzform für Achsen, z. B. „Dez. 26“. */
export function formatMonthShort(month: string): string {
  const [year, m] = month.split('-').map(Number)
  return region().monthShort.format(new Date(year, m - 1, 1))
}

export function formatDay(date: string): string {
  const [year, m, d] = date.split('-').map(Number)
  return region().day.format(new Date(year, m - 1, d))
}
