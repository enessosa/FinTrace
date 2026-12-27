import { describe, expect, it } from 'vitest'
import { DEFAULT_DRAFT, evenWeights, newestPlan, phaseTimeline, totalWeight, totalYears, validateDraft } from './plan'

describe('plan helpers', () => {
  it('sums years and weights', () => {
    expect(totalYears([{ monthlyAmount: 500, years: 10 }, { monthlyAmount: 1000, years: 15 }])).toBe(25)
    expect(totalWeight([{ isin: 'A', weight: 33.33 }, { isin: 'B', weight: 66.67 }])).toBe(100)
  })

  it('accepts the default draft', () => {
    expect(validateDraft(DEFAULT_DRAFT)).toBeNull()
  })

  it('rejects weights that do not add up to 100', () => {
    const draft = { ...DEFAULT_DRAFT, allocations: [{ isin: 'IE00B4L5Y983', weight: 60 }] }
    expect(validateDraft(draft)).toContain('60 %')
  })

  it('rejects duplicate ETFs, missing phases and too long plans', () => {
    expect(
      validateDraft({
        ...DEFAULT_DRAFT,
        allocations: [
          { isin: 'X', weight: 50 },
          { isin: 'X', weight: 50 },
        ],
      }),
    ).toContain('nur einmal')
    expect(validateDraft({ ...DEFAULT_DRAFT, phases: [] })).toContain('Phase')
    expect(validateDraft({ ...DEFAULT_DRAFT, phases: [{ monthlyAmount: 100, years: 61 }] })).toContain('61 Jahre')
  })

  it('rejects an ETF without weight even if the sum is 100', () => {
    const allocations = [...DEFAULT_DRAFT.allocations, { isin: 'DE0005933931', weight: 0 }]
    expect(totalWeight(allocations)).toBe(100)
    expect(validateDraft({ ...DEFAULT_DRAFT, allocations })).toContain('Gewicht über 0 %')
  })

  it('rejects invalid numbers', () => {
    const [allocation, ...allocations] = DEFAULT_DRAFT.allocations
    const [phase, ...phases] = DEFAULT_DRAFT.phases
    expect(validateDraft({ ...DEFAULT_DRAFT, initialCapital: NaN })).toContain('Startkapital')
    expect(validateDraft({ ...DEFAULT_DRAFT, inflationRate: NaN })).toContain('Inflation')
    expect(validateDraft({ ...DEFAULT_DRAFT, allocations: [{ ...allocation, weight: NaN }, ...allocations] })).toContain('Gewicht')
    expect(validateDraft({ ...DEFAULT_DRAFT, phases: [{ ...phase, monthlyAmount: NaN }, ...phases] })).toContain('Rate')
    expect(validateDraft({ ...DEFAULT_DRAFT, phases: [{ ...phase, years: NaN }, ...phases] })).toContain('Phase')
  })

  it('finds the most recently created plan regardless of order and later edits', () => {
    const plan = (id: number, createdAt: string, updatedAt = createdAt) => ({ ...DEFAULT_DRAFT, id, createdAt, updatedAt })
    const older = plan(1, '2026-01-01T10:00:00Z', '2026-12-01T10:00:00Z')
    const newer = plan(2, '2026-06-01T10:00:00Z')
    expect(newestPlan([older, newer])).toBe(newer)
    expect(newestPlan([newer, older])).toBe(newer)
    const sameTime = plan(3, newer.createdAt)
    expect(newestPlan([sameTime, newer])).toBe(sameTime)
    expect(newestPlan([])).toBeUndefined()
  })

  it('builds a timeline with start and end years', () => {
    const timeline = phaseTimeline([
      { monthlyAmount: 500, years: 10 },
      { monthlyAmount: 1000, years: 30 },
    ])
    expect(timeline.map((t) => [t.startYear, t.endYear])).toEqual([
      [0, 10],
      [10, 40],
    ])
    expect(timeline[0].share).toBe(0.25)
  })

  it('distributes weights evenly to exactly 100', () => {
    const weights = evenWeights(['A', 'B', 'C'])
    expect(totalWeight(weights)).toBe(100)
    expect(weights[1].weight).toBe(33.33)
    expect(evenWeights([])).toEqual([])
  })
})
