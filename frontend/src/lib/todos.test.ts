import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Asset } from '../api/assets'
import type { MonthPlan, Reserve } from '../api/months'
import { DEFAULT_SETTINGS } from '../api/settings'
import { TEST_ACCOUNTS } from '../test/accounts'
import { buildTodos as build } from './todos'

const buildTodos = (...[plan, reserves, assets]: [MonthPlan, Reserve[], Asset[]]) => build(TEST_ACCOUNTS, plan, reserves, assets, DEFAULT_SETTINGS)

const plan: MonthPlan = {
  month: '2027-01', amountsOnce: false, income: 1121, investment: 500, spending: 200, plannedBefore: null, spentBefore: null,
  subscriptionsTotal: 40, source: 'MEASURED_DISTRIBUTED', expected: {}, shortfall: 0, reserveMonths: [],
  start: { 1: 266, 2: 306, 3: 400, 4: 5500 },
  target: { 1: 240, 2: 306, 3: 426, 4: 5500 },
}
const reserve: Reserve = {
  id: 1, name: 'Ticket', amount: 50, alreadySaved: 50, startMonth: '2026-12', monthly: false, debited: false, debitDay: null,
  dueMonth: '2027-01', dueDate: '2027-01-05', paidOn: null, nextDebit: '2027-01-05', accountId: null,
}
const asset: Asset = { id: 1, name: 'Laptop', kind: 'KEEP', purchasePrice: null, marketValue: 900, valuedOn: '2026-12-01', note: null }

const titles = (...args: Parameters<typeof buildTodos>) => buildTodos(...args).map((t) => t.title)

describe('buildTodos', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 29) }))
  afterEach(() => vi.useRealTimers())

  it('lists transfers without accounts that fit', () => {
    const [todo] = buildTodos(plan, [], [])
    expect(todo.title).toBe('Geld umbuchen')
    expect(todo.detail.replaceAll('\u00a0', ' ')).toBe('Main −26,00 € · Sparkonto +26,00 €')
    expect(buildTodos({ ...plan, start: plan.target }, [], [])).toEqual([])
  })

  it('asks for balances when the month has none', () => {
    expect(titles({ ...plan, source: 'PROJECTED' }, [], [])).toEqual(['Kontostände eintragen'])
  })

  it('shows reserves that are due soon or overdue, but not paid or later ones', () => {
    const fits = { ...plan, start: plan.target }
    const todos = buildTodos(
      fits,
      [
        reserve,
        { ...reserve, name: 'Alt', dueMonth: '2026-12', dueDate: '2026-12-20' },
        { ...reserve, name: 'Bezahlt', paidOn: '2026-12-28' },
        { ...reserve, name: 'Später', dueDate: '2027-01-20' },
        { ...reserve, name: 'Fest', monthly: true, dueMonth: null, dueDate: null },
      ],
      [],
    )
    expect(todos.map((t) => [t.title.split(':')[0], t.urgent])).toEqual([['Ticket', false], ['Alt', true]])
  })

  it('asks for the transfer on the day before a monthly debit', () => {
    const kv = { ...reserve, name: 'KV', monthly: true, debited: true, debitDay: 30, dueMonth: null, dueDate: null, nextDebit: '2026-12-30' }
    const todos = buildTodos({ ...plan, start: plan.target }, [kv, { ...kv, name: 'Später', nextDebit: '2026-12-31' }], [])
    expect(todos.map((t) => t.detail)).toEqual(['Von Rückstellungen, KV wird am 30.12.2026 abgebucht.'])
  })

  it('needs no transfer when the account can be debited directly', () => {
    const direct = TEST_ACCOUNTS.map((a) => (a.rule === 'RESERVES' ? { ...a, directDebit: true } : a))
    const kv = { ...reserve, name: 'KV', monthly: true, debited: true, debitDay: 30, dueMonth: null, dueDate: null, nextDebit: '2026-12-30' }
    const todos = build(direct, { ...plan, start: plan.target }, [kv, reserve], [], DEFAULT_SETTINGS)
    expect(todos.map((t) => t.detail)).toEqual(['Fällig 05.01.2027.'])
  })

  it('collects outdated market prices', () => {
    const todos = buildTodos({ ...plan, start: plan.target }, [], [asset, { ...asset, name: 'Monitor', valuedOn: '2026-03-01' }])
    expect(todos).toEqual([{ title: 'Marktpreise prüfen', detail: 'Monitor', to: '/werte' }])
  })
})
