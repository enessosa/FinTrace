import { get, put } from './client'

/** Ausgaben des Monats / Bedarf der Rückstellungen / Stand plus Spar-Kategorien / fester Zielbetrag / der Rest */
export type AccountRule = 'SPENDING' | 'RESERVES' | 'CONTRIBUTION' | 'TARGET_AMOUNT' | 'REMAINDER'

export interface Account {
  id: number
  name: string
  color: string
  /** inaktive Konten gibt es nur noch wegen alter Bestandsaufnahmen */
  active: boolean
  rule: AccountRule
  /** nur bei TARGET_AMOUNT */
  targetAmount: number | null
  /** hier kommt das Gehalt an */
  receivesIncome: boolean
  /** von hier kann abgebucht werden, sonst muss das Geld vorher aufs Gehaltskonto */
  directDebit: boolean
  /** Wert schwankt: zählt nicht zu „Ausgegeben“ und wächst mit der Rendite des Sparplans */
  marketValued: boolean
}

/** Betrag je Konto (Id) */
export type Balances = Record<number, number>

export const fetchAccounts = () => get<Account[]>('/accounts')

/** Ersetzt alle Konten. Neue haben im Entwurf eine negative Id und bekommen beim Speichern eine echte. */
export const saveAccounts = (accounts: Account[]) => put<Account[]>('/accounts', accounts.map((a) => ({ ...a, id: a.id < 0 ? null : a.id })))
