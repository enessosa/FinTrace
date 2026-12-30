import { createContext, useContext } from 'react'
import type { Account, AccountRule, Balances } from '../api/accounts'

interface AccountsState {
  /** in der eingestellten Reihenfolge, auch inaktive */
  accounts: Account[]
  replace: (accounts: Account[]) => void
}

export const AccountsContext = createContext<AccountsState>({ accounts: [], replace: () => {} })

export const useAccounts = () => useContext(AccountsContext)

export const activeAccounts = (accounts: Account[]) => accounts.filter((a) => a.active)

/** Aktive Konten und stillgelegte, auf denen laut diesen Ständen noch Geld liegt. */
export const shownAccounts = (accounts: Account[], ...balances: Balances[]) => accounts.filter((a) => a.active || balances.some((b) => b[a.id]))

export const RULES: Record<AccountRule, { label: string; caption: string }> = {
  SPENDING: { label: 'Ausgaben', caption: 'Soll: Abos und Ausgaben des Monats.' },
  RESERVES: { label: 'Rückstellungen', caption: 'Soll: was alle Rückstellungen am Monatsanfang brauchen.' },
  CONTRIBUTION: { label: 'Einzahlung', caption: 'Soll: bisheriger Stand plus Spar-Kategorien aus dem Monatsbudget.' },
  TARGET_AMOUNT: { label: 'Fester Zielbetrag', caption: 'Soll: immer derselbe Betrag, z. B. ein Notgroschen.' },
  REMAINDER: { label: 'Rest', caption: 'Soll: alles, was die anderen Konten nicht brauchen.' },
}

const nameOf = (account: Account | undefined, fallback: string) => account?.name ?? fallback

export const incomeName = (accounts: Account[]) => nameOf(activeAccounts(accounts).find((a) => a.receivesIncome), 'das Gehaltskonto')

export const remainderName = (accounts: Account[]) => nameOf(activeAccounts(accounts).find((a) => a.rule === 'REMAINDER'), 'das Konto für den Rest')

export const accountsWithRule = (accounts: Account[], rule: AccountRule) => activeAccounts(accounts).filter((a) => a.rule === rule)

/** Wohin die Spar-Kategorien gehen, z. B. „Einzahlung auf Depot“. */
export function contributionLabel(accounts: Account[]): string {
  const names = accountsWithRule(accounts, 'CONTRIBUTION').map((a) => a.name)
  return names.length === 0 ? 'Sparen' : `Einzahlung auf ${names.join(', ')}`
}

/** Konto, auf dem das Geld für eine Rückstellung liegt. */
export function reserveAccount(accounts: Account[], accountId: number | null): Account | undefined {
  const all = accountsWithRule(accounts, 'RESERVES')
  return all.find((a) => a.id === accountId) ?? all[0]
}
