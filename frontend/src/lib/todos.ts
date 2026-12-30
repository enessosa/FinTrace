import type { Account } from '../api/accounts'
import type { Asset } from '../api/assets'
import type { MonthPlan, Reserve } from '../api/months'
import type { Settings } from '../api/settings'
import { incomeName, remainderName, reserveAccount } from './accounts'
import { formatEuro } from './format'
import { addMonths, currentMonth, formatDay, formatMonth, today } from './month'

export interface Todo {
  title: string
  detail: string
  to: string
  urgent?: boolean
}

function inDays(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return today(date)
}

export function isStale(asset: Asset, staleMonths: number): boolean {
  return asset.valuedOn.slice(0, 7) < addMonths(currentMonth(), -staleMonths)
}

export function isOverdue(r: Reserve): boolean {
  if (r.paidOn !== null || r.dueMonth === null) return false
  return r.dueDate ? r.dueDate < today() : r.dueMonth < currentMonth()
}

function isDueSoon(r: Reserve, days: number): boolean {
  if (r.paidOn !== null || r.dueMonth === null) return false
  return r.dueDate ? r.dueDate <= inDays(days) : r.dueMonth <= currentMonth()
}

/** Feste Rücklage, die in den nächsten Tagen abgebucht wird. */
function isDebitedSoon(r: Reserve, days: number): boolean {
  return r.monthly && r.nextDebit !== null && r.nextDebit <= inDays(days)
}

/** Was auf den Konten noch zu verschieben ist, z. B. „Giro −26,07 € · Tagesgeld +26,07 €“. */
function transfers(accounts: Account[], { start, target }: MonthPlan): string {
  return accounts
    .map((a) => ({ label: a.name, change: Math.round(((target[a.id] ?? 0) - (start[a.id] ?? 0)) * 100) / 100 }))
    .filter((a) => a.change !== 0)
    .map((a) => `${a.label} ${a.change < 0 ? '−' : '+'}${formatEuro(Math.abs(a.change))}`)
    .join(' · ')
}

export function buildTodos(accounts: Account[], plan: MonthPlan, reserves: Reserve[], assets: Asset[], settings: Settings): Todo[] {
  const todos: Todo[] = []
  if (plan.shortfall > 0) {
    todos.push({
      title: `Es fehlen ${formatEuro(plan.shortfall)}`,
      detail: `Gehalt und ${remainderName(accounts)} reichen für ${formatMonth(plan.month)} nicht.`,
      to: '/monat',
      urgent: true,
    })
  }
  if (plan.source === 'UNKNOWN' || plan.source === 'PROJECTED') {
    todos.push({ title: 'Kontostände eintragen', detail: `Für ${formatMonth(plan.month)}, sobald das Gehalt da ist.`, to: '/monat' })
  } else {
    const detail = transfers(accounts, plan)
    if (detail) todos.push({ title: 'Geld umbuchen', detail, to: '/monat' })
  }
  // Kann vom Konto direkt abgebucht werden, ist nichts zu überweisen.
  const needsTransfer = (r: Reserve) => reserveAccount(accounts, r.accountId)?.directDebit === false
  for (const r of reserves.filter((r) => needsTransfer(r) && isDebitedSoon(r, settings.debitDaysBefore))) {
    todos.push({
      title: `${formatEuro(r.amount)} auf ${incomeName(accounts)} überweisen`,
      detail: `Von ${reserveAccount(accounts, r.accountId)!.name}, ${r.name} wird am ${formatDay(r.nextDebit!)} abgebucht.`,
      to: '/monat',
    })
  }
  for (const r of reserves.filter((r) => isDueSoon(r, settings.dueSoonDays))) {
    const due = r.dueDate ? formatDay(r.dueDate) : formatMonth(r.dueMonth!)
    const overdue = isOverdue(r)
    const transfer = needsTransfer(r) ? ` Vorher von ${reserveAccount(accounts, r.accountId)!.name} auf ${incomeName(accounts)} überweisen.` : ''
    todos.push({
      title: `${r.name}: ${formatEuro(r.amount)}`,
      detail: overdue ? `War fällig ${due}. Schon bezahlt? Dann abhaken.` : `Fällig ${due}.${transfer}`,
      to: '/monat',
      urgent: overdue,
    })
  }
  const stale = assets.filter((a) => isStale(a, settings.staleMonths))
  if (stale.length > 0) {
    todos.push({ title: 'Marktpreise prüfen', detail: stale.map((a) => a.name).join(', '), to: '/werte' })
  }
  return todos
}
