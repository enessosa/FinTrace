const monthLong = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' })
const monthShort = new Intl.DateTimeFormat('de-DE', { month: 'short', year: '2-digit' })
const dayShort = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })

const pad = (n: number) => String(n).padStart(2, '0')

/** Heutiges Datum in Ortszeit (toISOString wäre UTC und nachts einen Tag zurück). */
export function today(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function currentMonth(now = new Date()): string {
  return today(now).slice(0, 7)
}

/** Monat, der gerade geplant wird: Ende des Monats kommt das Gehalt für den nächsten. `planningDay` steht in den Einstellungen. */
export function planningMonth(planningDay: number, now = new Date()): string {
  return addMonths(currentMonth(now), now.getDate() >= planningDay ? 1 : 0)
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
  return monthLong.format(new Date(year, m - 1, 1))
}

/** Kurzform für Achsen, z. B. „Dez. 26“. */
export function formatMonthShort(month: string): string {
  const [year, m] = month.split('-').map(Number)
  return monthShort.format(new Date(year, m - 1, 1))
}

export function formatDay(date: string): string {
  const [year, m, d] = date.split('-').map(Number)
  return dayShort.format(new Date(year, m - 1, d))
}
