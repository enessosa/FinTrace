import type { BillingCycle, Subscription } from '../api/subscriptions'

export const CYCLE_LABELS: Record<BillingCycle, string> = {
  WEEKLY: 'Wöchentlich',
  MONTHLY: 'Monatlich',
  QUARTERLY: 'Vierteljährlich',
  SEMI_ANNUAL: 'Halbjährlich',
  YEARLY: 'Jährlich',
}

export const PAYMENTS_PER_YEAR: Record<BillingCycle, number> = {
  WEEKLY: 52,
  MONTHLY: 12,
  QUARTERLY: 4,
  SEMI_ANNUAL: 2,
  YEARLY: 1,
}

/** Gleiche Normierung wie im Backend, für die Vorschau im Formular. */
export function monthlyCost(amount: number, cycle: BillingCycle): number {
  return Math.round(((amount * PAYMENTS_PER_YEAR[cycle]) / 12) * 100) / 100
}

export function yearlyCost(amount: number, cycle: BillingCycle): number {
  return Math.round(amount * PAYMENTS_PER_YEAR[cycle] * 100) / 100
}

/** Summen der aktiven Abos: erst summieren (in Cent), dann runden – wie im Backend. */
export function activeTotals(subscriptions: Subscription[]): { monthly: number; yearly: number } {
  const cents = subscriptions.filter((s) => s.active).reduce((sum, s) => sum + Math.round(s.yearlyCost * 100), 0)
  return { monthly: Math.round(cents / 12) / 100, yearly: cents / 100 }
}
