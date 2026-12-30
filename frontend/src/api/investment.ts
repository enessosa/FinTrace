import { del, get, post, put } from './client'

export interface Etf {
  isin: string
  name: string
  index: string
  assetClass: string
  ter: number
  expectedReturn: number
  volatility: number
}

export interface Allocation {
  isin: string
  weight: number
}

export interface Phase {
  monthlyAmount: number
  years: number
}

export interface PlanDraft {
  name: string
  initialCapital: number
  inflationRate: number
  allocations: Allocation[]
  phases: Phase[]
}

export interface InvestmentPlan extends PlanDraft {
  id: number
  createdAt: string
  updatedAt: string
}

export interface YearPoint {
  year: number
  deposits: number
  expected: number
  expectedReal: number
  p10: number
  p50: number
  p90: number
}

export interface SimulationResult {
  expectedReturn: number
  volatility: number
  totalYears: number
  totalDeposits: number
  finalExpected: number
  finalExpectedReal: number
  finalP10: number
  finalP50: number
  finalP90: number
  phaseBoundaries: number[]
  points: YearPoint[]
}

export const fetchEtfs = () => get<Etf[]>('/etfs')
export const createEtf = (etf: Etf) => post<Etf>('/etfs', etf)
export const updateEtf = (etf: Etf) => put<Etf>(`/etfs/${etf.isin}`, etf)
export const deleteEtf = (isin: string) => del(`/etfs/${isin}`)
export const fetchPlans = () => get<InvestmentPlan[]>('/investment-plans')
export const createPlan = (draft: PlanDraft) => post<InvestmentPlan>('/investment-plans', draft)
export const updatePlan = (id: number, draft: PlanDraft) => put<InvestmentPlan>(`/investment-plans/${id}`, draft)
export const deletePlan = (id: number) => del(`/investment-plans/${id}`)

export function simulate(draft: PlanDraft, signal?: AbortSignal) {
  return post<SimulationResult>('/simulations', {
    initialCapital: draft.initialCapital,
    inflationRate: draft.inflationRate,
    allocations: draft.allocations,
    phases: draft.phases,
  }).then((result) => {
    signal?.throwIfAborted()
    return result
  })
}
