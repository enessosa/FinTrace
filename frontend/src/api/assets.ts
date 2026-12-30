import type { Balances } from './accounts'
import { del, get, post, put } from './client'

/** Verkauf möglich / Verkauf nie / Schuld */
export type AssetKind = 'SELLABLE' | 'KEEP' | 'DEBT'

export interface Asset {
  id: number
  name: string
  kind: AssetKind
  /** null, wenn unbekannt oder bei Schulden */
  purchasePrice: number | null
  /** Marktpreis, bei Schulden der offene Betrag */
  marketValue: number
  valuedOn: string
  note: string | null
}

export type AssetInput = Omit<Asset, 'id'>

export interface BalanceSheet {
  items: Asset[]
  /** Monat der letzten Bestandsaufnahme */
  accountsMonth: string | null
  accounts: Balances | null
  sellable: number
  keep: number
  debts: number
  reserves: number
  total: number
  netWorth: number
  /** Reinvermögen ohne Sachen, die nie verkauft werden */
  available: number
}

export const fetchBalanceSheet = () => get<BalanceSheet>('/balance-sheet')
export const createAsset = (input: AssetInput) => post<Asset>('/assets', input)
export const updateAsset = (id: number, input: AssetInput) => put<Asset>(`/assets/${id}`, input)
export const deleteAsset = (id: number) => del(`/assets/${id}`)
