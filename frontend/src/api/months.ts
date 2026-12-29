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

export interface MonthPlan {
  month: string
  income: number
  extraIncome: number
  investment: number
  reserves: number
  rest: number
  savings: number
  mainStays: number
  mainNeeded: number
  mainOpen: number
  free: number
  subscriptionsTotal: number
  fixedTotal: number
  entriesTotal: number
  reservesBalance: number
  reservesPayout: number
  /** date === null: Abo ohne Startdatum, Durchschnittskosten pro Monat */
  subscriptions: { name: string; amount: number; date: string | null }[]
  fixedExpenses: { name: string; amount: number }[]
  entries: MonthEntry[]
  reserveMonths: { id: number; contribution: number; balance: number }[]
}

export interface MonthAmountsInput {
  income: number
  investment: number
  savings: number
  /** true: ab diesem Monat, false: nur in diesem Monat */
  onward: boolean
}

export const fetchMonthPlans = (from: string, count: number) => get<MonthPlan[]>(`/months/${from}?count=${count}`)
export const saveMonthAmounts = (month: string, input: MonthAmountsInput) => put<void>(`/months/${month}/amounts`, input)

export const createMonthEntry = (input: MonthEntryInput) => post<MonthEntry>('/month-entries', input)
export const updateMonthEntry = (id: number, input: MonthEntryInput) => put<MonthEntry>(`/month-entries/${id}`, input)
export const deleteMonthEntry = (id: number) => del(`/month-entries/${id}`)

export const fetchReserves = () => get<Reserve[]>('/reserves')
export const createReserve = (input: ReserveInput) => post<Reserve>('/reserves', input)
export const updateReserve = (id: number, input: ReserveInput) => put<Reserve>(`/reserves/${id}`, input)
export const deleteReserve = (id: number) => del(`/reserves/${id}`)
