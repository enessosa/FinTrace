import type { BudgetItemType } from './budget'
import { del, get, post, put } from './client'

/** Monate sind immer „JJJJ-MM“, Tage „JJJJ-MM-TT“. */
export interface MonthEntry {
  id: number
  name: string
  amount: number
  type: BudgetItemType
  month: string
  dueDate: string | null
  done: boolean
}

export type MonthEntryInput = Omit<MonthEntry, 'id'>

export interface Reserve {
  id: number
  name: string
  amount: number
  alreadySaved: number
  startMonth: string
  dueMonth: string
  dueDate: string | null
  paidOn: string | null
}

export type ReserveInput = Omit<Reserve, 'id'>

/** Gehalt noch nicht da / auf Main, aber nicht verteilt / schon auf die Konten verteilt */
export type SalaryState = 'PENDING' | 'RECEIVED' | 'DISTRIBUTED'

export interface Balances {
  main: number
  reserves: number
  savings: number
  depot: number
  /** null: hochgerechnet, sonst aus einer Bestandsaufnahme */
  salary: SalaryState | null
}

export interface MonthPlan {
  month: string
  /** Gehalt, Anlage usw. gelten nur für diesen Monat */
  amountsOnce: boolean
  income: number
  extraIncome: number
  investment: number
  /** Überweisung aufs Rückstellungskonto, vorhandener Stand schon abgezogen */
  reserves: number
  /** Summe der Monatsraten ohne Blick auf den Kontostand */
  reservesPlanned: number
  rest: number
  savings: number
  mainNeeded: number
  spending: number
  /** muss auf Main sein: mainNeeded + spending */
  mainTarget: number
  /** muss von den Einnahmen auf Main bleiben */
  mainFromIncome: number
  /** von den Einnahmen noch zu verteilen */
  incomeLeft: number
  mainOpen: number
  /** übrig auf Main am Monatsende */
  free: number
  subscriptionsTotal: number
  fixedTotal: number
  entriesTotal: number
  /** muss diesen Monat auf dem Rückstellungskonto sein, vor Zahlungen */
  reservesNeeded: number
  reservesBalance: number
  reservesPayout: number
  /** null, solange es keine Bestandsaufnahme gibt */
  start: Balances | null
  end: Balances | null
  /** date === null: Abo ohne Startdatum, Durchschnittskosten pro Monat */
  subscriptions: { name: string; amount: number; date: string | null }[]
  fixedExpenses: { name: string; amount: number }[]
  entries: MonthEntry[]
  reserveMonths: { id: number; contribution: number; needed: number; balance: number }[]
}

export interface MonthAmountsInput {
  income: number
  investment: number
  savings: number
  spending: number
  /** true: ab diesem Monat, false: nur in diesem Monat */
  onward: boolean
}

export const fetchMonthPlans = (from: string, count: number) => get<MonthPlan[]>(`/months/${from}?count=${count}`)
export const saveMonthAmounts = (month: string, input: MonthAmountsInput) => put<void>(`/months/${month}/amounts`, input)

export const saveMonthBalance = (month: string, input: Balances & { salary: SalaryState }) => put<void>(`/months/${month}/balance`, input)
export const deleteMonthBalance = (month: string) => del(`/months/${month}/balance`)

export const createMonthEntry = (input: MonthEntryInput) => post<MonthEntry>('/month-entries', input)
export const updateMonthEntry = (id: number, input: MonthEntryInput) => put<MonthEntry>(`/month-entries/${id}`, input)
export const deleteMonthEntry = (id: number) => del(`/month-entries/${id}`)

export const fetchReserves = () => get<Reserve[]>('/reserves')
export const createReserve = (input: ReserveInput) => post<Reserve>('/reserves', input)
export const updateReserve = (id: number, input: ReserveInput) => put<Reserve>(`/reserves/${id}`, input)
export const deleteReserve = (id: number) => del(`/reserves/${id}`)
