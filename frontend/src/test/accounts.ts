import type { Account } from '../api/accounts'

const base = { active: true, targetAmount: null, receivesIncome: false, directDebit: false, marketValued: false }

/** Wie die Vorlage in V10__account.sql. */
export const TEST_ACCOUNTS: Account[] = [
  { ...base, id: 1, name: 'Main', color: '#257de0', rule: 'SPENDING', receivesIncome: true, directDebit: true },
  { ...base, id: 2, name: 'Rückstellungen', color: '#00b894', rule: 'RESERVES' },
  { ...base, id: 3, name: 'Sparkonto', color: '#f2a600', rule: 'REMAINDER' },
  { ...base, id: 4, name: 'Depot', color: '#8a2f6b', rule: 'CONTRIBUTION', marketValued: true },
]
