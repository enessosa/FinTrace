import { describe, expect, it } from 'vitest'
import type { Subscription } from '../api/subscriptions'
import { visibleSubscriptions } from './sortSubscriptions'
import { activeTotals, monthlyCost, yearlyCost } from './subscriptions'

describe('subscription costs', () => {
  it('normalises every cycle like the backend', () => {
    expect(monthlyCost(12.99, 'MONTHLY')).toBe(12.99)
    expect(monthlyCost(120, 'YEARLY')).toBe(10)
    expect(monthlyCost(60, 'QUARTERLY')).toBe(20)
    expect(monthlyCost(60, 'SEMI_ANNUAL')).toBe(10)
    expect(monthlyCost(10, 'WEEKLY')).toBe(43.33)
    expect(yearlyCost(10, 'WEEKLY')).toBe(520)
  })
})

const sub = (id: number, name: string, yearlyCost: number, active = true): Subscription => ({
  id,
  name,
  amount: yearlyCost,
  billingCycle: 'YEARLY',
  category: null,
  startDate: null,
  active,
  note: null, accountId: null,
  monthlyCost: yearlyCost / 12,
  yearlyCost,
})

describe('visibleSubscriptions', () => {
  const list = [sub(1, 'Zeitung', 50), sub(2, 'Amazon', 90), sub(3, 'Gym', 360, false)]

  it('hides paused subscriptions unless all are requested', () => {
    expect(visibleSubscriptions(list, 'active', 'name').map((s) => s.name)).toEqual(['Amazon', 'Zeitung'])
    expect(visibleSubscriptions(list, 'all', 'name')).toHaveLength(3)
  })

  it('sorts by yearly cost descending', () => {
    expect(visibleSubscriptions(list, 'all', 'cost').map((s) => s.id)).toEqual([3, 2, 1])
  })
})

describe('activeTotals', () => {
  it('sums first and rounds afterwards', () => {
    const list = Array.from({ length: 12 }, (_, i) => sub(i, `Abo ${i}`, 10))
    expect(activeTotals(list)).toEqual({ monthly: 10, yearly: 120 })
  })

  it('ignores paused subscriptions', () => {
    expect(activeTotals([sub(1, 'A', 24), sub(2, 'B', 360, false)])).toEqual({ monthly: 2, yearly: 24 })
  })
})
