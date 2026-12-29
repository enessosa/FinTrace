import type { Asset } from '../api/assets'
import type { Balances, MonthPlan, Reserve } from '../api/months'
import { formatEuro } from './format'
import { addMonths, currentMonth, formatDay, formatMonth, today } from './month'

/** Danach gilt ein Marktpreis als veraltet. */
const STALE_MONTHS = 6
/** So viele Tage vorher erscheint eine fällige Rückstellung. */
const DUE_SOON_DAYS = 14

export interface Todo {
  title: string
  detail: string
  to: string
  urgent?: boolean
}

const ACCOUNTS: { key: keyof Balances; label: string }[] = [
  { key: 'main', label: 'Main' },
  { key: 'reserves', label: 'Rückstellungen' },
  { key: 'savings', label: 'Sparkonto' },
  { key: 'depot', label: 'Depot' },
]

export function isStale(asset: Asset): boolean {
  return asset.valuedOn.slice(0, 7) < addMonths(currentMonth(), -STALE_MONTHS)
}

export function isOverdue(r: Reserve): boolean {
  if (r.paidOn !== null || r.dueMonth === null) return false
  return r.dueDate ? r.dueDate < today() : r.dueMonth < currentMonth()
}

function isDueSoon(r: Reserve): boolean {
  if (r.paidOn !== null || r.dueMonth === null) return false
  const limit = new Date()
  limit.setDate(limit.getDate() + DUE_SOON_DAYS)
  return r.dueDate ? r.dueDate <= today(limit) : r.dueMonth <= currentMonth()
}

/** Feste Rücklage, die heute oder morgen abgebucht wird. */
function isDebitedNext(r: Reserve): boolean {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  return r.monthly && r.nextDebit !== null && r.nextDebit <= today(tomorrow)
}

/** Was auf den Konten noch zu verschieben ist, z. B. „Main −26,07 € · Sparkonto +26,07 €“. */
function transfers({ start, target }: MonthPlan): string {
  return ACCOUNTS.map((a) => ({ label: a.label, change: Math.round((target[a.key] - start[a.key]) * 100) / 100 }))
    .filter((a) => a.change !== 0)
    .map((a) => `${a.label} ${a.change < 0 ? '−' : '+'}${formatEuro(Math.abs(a.change))}`)
    .join(' · ')
}

export function buildTodos(plan: MonthPlan, reserves: Reserve[], assets: Asset[]): Todo[] {
  const todos: Todo[] = []
  if (plan.shortfall > 0) {
    todos.push({
      title: `Es fehlen ${formatEuro(plan.shortfall)}`,
      detail: `Gehalt und Sparkonto reichen für ${formatMonth(plan.month)} nicht.`,
      to: '/monat',
      urgent: true,
    })
  }
  if (plan.source === 'UNKNOWN' || plan.source === 'PROJECTED') {
    todos.push({ title: 'Kontostände eintragen', detail: `Für ${formatMonth(plan.month)}, sobald das Gehalt da ist.`, to: '/monat' })
  } else {
    const detail = transfers(plan)
    if (detail) todos.push({ title: 'Geld umbuchen', detail, to: '/monat' })
  }
  for (const r of reserves.filter(isDebitedNext)) {
    todos.push({
      title: `${formatEuro(r.amount)} auf Main überweisen`,
      detail: `Von Rückstellungen, ${r.name} wird am ${formatDay(r.nextDebit!)} abgebucht.`,
      to: '/monat',
    })
  }
  for (const r of reserves.filter(isDueSoon)) {
    const due = r.dueDate ? formatDay(r.dueDate) : formatMonth(r.dueMonth!)
    const overdue = isOverdue(r)
    todos.push({
      title: `${r.name}: ${formatEuro(r.amount)}`,
      detail: overdue ? `War fällig ${due}. Schon bezahlt? Dann abhaken.` : `Fällig ${due}. Vorher von Rückstellungen auf Main überweisen.`,
      to: '/monat',
      urgent: overdue,
    })
  }
  const stale = assets.filter(isStale)
  if (stale.length > 0) {
    todos.push({ title: 'Marktpreise prüfen', detail: stale.map((a) => a.name).join(', '), to: '/werte' })
  }
  return todos
}
