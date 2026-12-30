import type { Balances } from './accounts'
import { del, get, post, put } from './client'

/** Monate sind immer „JJJJ-MM“, Tage „JJJJ-MM-TT“. */
export interface Reserve {
  id: number
  name: string
  amount: number
  alreadySaved: number
  startMonth: string
  /** feste Rücklage: amount geht jeden Monat aufs Konto, ohne Fälligkeit */
  monthly: boolean
  /** feste Rücklage: wird jeden Monat abgebucht, sonst sammelt sie sich an */
  debited: boolean
  /** Tag der monatlichen Abbuchung, null wenn unbekannt */
  debitDay: number | null
  dueMonth: string | null
  dueDate: string | null
  paidOn: string | null
  /** nächster Tag, an dem das Geld zum Abbuchen gebraucht wird */
  nextDebit: string | null
  /** zugeordnetes Konto, null = erstes mit passender Regel */
  accountId: number | null
}

export type ReserveInput = Omit<Reserve, 'id' | 'nextDebit'>

/** keine Bestandsaufnahme / hochgerechnet / eingetragen / eingetragen, Gehalt schon verteilt */
export type StartSource = 'UNKNOWN' | 'PROJECTED' | 'MEASURED' | 'MEASURED_DISTRIBUTED'

export interface MonthPlan {
  month: string
  /** Ausnahme nur für diesen Monat, sonst gelten die Werte aus dem Monatsbudget */
  amountsOnce: boolean
  income: number
  investment: number
  spending: number
  /** im Vormonat eingeplant bzw. laut Bestandsaufnahmen ausgegeben */
  plannedBefore: number | null
  spentBefore: number | null
  subscriptionsTotal: number
  source: StartSource
  /** Stände mit Gehalt, vor dem Verteilen */
  start: Balances
  /** Soll am Monatsanfang; bei UNKNOWN sind es bei CONTRIBUTION und REMAINDER nur die Beträge, die dazukommen */
  target: Balances
  /** schwankende Konten mit der erwarteten Rendite, leer ohne Sparplan; target enthält dort nur die Einzahlungen */
  expected: Balances
  shortfall: number
  reserveMonths: { id: number; needed: number }[]
}

/** Alle Konten zusammen, schwankende mit erwarteter Rendite. */
export const totalWealth = ({ target, expected }: MonthPlan) =>
  Object.values({ ...target, ...expected }).reduce((sum, amount) => sum + amount, 0)

export interface MonthAmountsInput {
  income: number
  investment: number
  /** alle Ausgaben außer den Abos */
  spending: number
}

export const fetchMonthPlans = (from: string, count: number) => get<MonthPlan[]>(`/months/${from}?count=${count}`)
export const saveMonthAmounts = (month: string, input: MonthAmountsInput) => put<void>(`/months/${month}/amounts`, input)
export const deleteMonthAmounts = (month: string) => del(`/months/${month}/amounts`)

export const saveMonthBalance = (month: string, input: { balances: Balances; distributed: boolean }) => put<void>(`/months/${month}/balance`, input)
export const deleteMonthBalance = (month: string) => del(`/months/${month}/balance`)

export const fetchReserves = () => get<Reserve[]>('/reserves')
export const createReserve = (input: ReserveInput) => post<Reserve>('/reserves', input)
export const updateReserve = (id: number, input: ReserveInput) => put<Reserve>(`/reserves/${id}`, input)
export const deleteReserve = (id: number) => del(`/reserves/${id}`)
