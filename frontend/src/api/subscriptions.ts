import { del, get, post, put } from './client'

export const BILLING_CYCLES = ['WEEKLY', 'MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'YEARLY'] as const
export type BillingCycle = (typeof BILLING_CYCLES)[number]

export interface Subscription {
  id: number
  name: string
  amount: number
  billingCycle: BillingCycle
  category: string | null
  startDate: string | null
  active: boolean
  note: string | null
  /** zugeordnetes Konto, null = erstes mit passender Regel */
  accountId: number | null
  monthlyCost: number
  yearlyCost: number
}

export type SubscriptionInput = Pick<
  Subscription,
  'name' | 'amount' | 'billingCycle' | 'category' | 'startDate' | 'active' | 'note' | 'accountId'
>

export interface SubscriptionCategoryCost {
  category: string
  monthly: number
  yearly: number
  count: number
}

export interface SubscriptionSummary {
  activeCount: number
  totalCount: number
  monthlyTotal: number
  yearlyTotal: number
  mostExpensive: Subscription | null
  categories: SubscriptionCategoryCost[]
}

export const fetchSubscriptions = () => get<Subscription[]>('/subscriptions')
export const fetchSubscriptionSummary = () => get<SubscriptionSummary>('/subscriptions/summary')
export const createSubscription = (input: SubscriptionInput) => post<Subscription>('/subscriptions', input)
export const updateSubscription = (id: number, input: SubscriptionInput) =>
  put<Subscription>(`/subscriptions/${id}`, input)
export const deleteSubscription = (id: number) => del(`/subscriptions/${id}`)
