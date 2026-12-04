import type { Allocation, Phase, PlanDraft } from '../api/investment'

export const MAX_YEARS = 60

export const DEFAULT_DRAFT: PlanDraft = {
  name: 'Mein Sparplan',
  initialCapital: 0,
  inflationRate: 2,
  allocations: [
    { isin: 'IE00B4L5Y983', weight: 70 },
    { isin: 'IE00BKM4GZ66', weight: 30 },
  ],
  phases: [
    { monthlyAmount: 500, years: 10 },
    { monthlyAmount: 1000, years: 10 },
  ],
}

export function totalYears(phases: Phase[]): number {
  return phases.reduce((sum, p) => sum + p.years, 0)
}

export function totalWeight(allocations: Allocation[]): number {
  return Math.round(allocations.reduce((sum, a) => sum + a.weight, 0) * 100) / 100
}

/** Fehlermeldung, wenn der Entwurf so nicht simuliert werden kann, sonst null. */
export function validateDraft(draft: PlanDraft): string | null {
  if (draft.allocations.length === 0) return 'Wähle mindestens einen ETF aus.'
  const isins = new Set(draft.allocations.map((a) => a.isin))
  if (isins.size !== draft.allocations.length) return 'Jeder ETF darf nur einmal vorkommen.'
  const weight = totalWeight(draft.allocations)
  if (Math.abs(weight - 100) > 0.01) return `Die Gewichte ergeben ${weight} % statt 100 %.`
  if (draft.phases.length === 0) return 'Lege mindestens eine Phase an.'
  if (draft.phases.some((p) => p.years < 1)) return 'Jede Phase muss mindestens ein Jahr dauern.'
  if (draft.phases.some((p) => p.monthlyAmount < 0)) return 'Raten dürfen nicht negativ sein.'
  const years = totalYears(draft.phases)
  if (years > MAX_YEARS) return `Die Phasen dauern zusammen ${years} Jahre (max. ${MAX_YEARS}).`
  return null
}

/** Phasen als Zeitstrahl: Start-/Endjahr und Anteil an der Gesamtdauer. */
export function phaseTimeline(phases: Phase[]) {
  const total = totalYears(phases) || 1
  let start = 0
  return phases.map((phase, index) => {
    const segment = { index, ...phase, startYear: start, endYear: start + phase.years, share: phase.years / total }
    start += phase.years
    return segment
  })
}

/** Verteilt die Gewichte gleichmäßig auf alle ETFs (Rest auf den ersten), Summe exakt 100. */
export function evenWeights(isins: string[]): Allocation[] {
  if (isins.length === 0) return []
  const base = Math.floor((100 / isins.length) * 100) / 100
  const rest = Math.round((100 - base * isins.length) * 100) / 100
  return isins.map((isin, i) => ({ isin, weight: i === 0 ? Math.round((base + rest) * 100) / 100 : base }))
}
