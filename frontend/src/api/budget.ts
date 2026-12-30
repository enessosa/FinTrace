import { del, get, post, put } from './client'

export type BudgetItemType = 'INCOME' | 'EXPENSE'

export interface BudgetCategory {
  id: number
  name: string
  color: string
  savings: boolean
  sortOrder: number
  /** zugeordnetes Konto, null = erstes mit passender Regel */
  accountId: number | null
}

export type CategoryInput = Omit<BudgetCategory, 'id'>

export interface BudgetItem {
  id: number
  name: string
  amount: number
  type: BudgetItemType
  categoryId: number | null
  note: string | null
}

export type BudgetItemInput = Omit<BudgetItem, 'id'>

export interface CategoryTotal {
  /** null = virtuelle Kategorie (z. B. „Abos“ oder „Rückstellungen“) */
  id: number | null
  name: string
  color: string
  savings: boolean
  amount: number
  share: number
}

export interface BudgetSummary {
  totalIncome: number
  totalExpenses: number
  subscriptionsMonthly: number
  /** feste Rücklagen aus dem Monatsplan */
  reservesMonthly: number
  remaining: number
  savingsRate: number
  plannedShare: number
  categories: CategoryTotal[]
}

export const fetchBudgetSummary = () => get<BudgetSummary>('/budget/summary')
export const fetchCategories = () => get<BudgetCategory[]>('/budget/categories')
export const createCategory = (input: CategoryInput) => post<BudgetCategory>('/budget/categories', input)
export const updateCategory = (id: number, input: CategoryInput) => put<BudgetCategory>(`/budget/categories/${id}`, input)
export const deleteCategory = (id: number) => del(`/budget/categories/${id}`)

export const fetchBudgetItems = () => get<BudgetItem[]>('/budget/items')
export const createBudgetItem = (input: BudgetItemInput) => post<BudgetItem>('/budget/items', input)
export const updateBudgetItem = (id: number, input: BudgetItemInput) => put<BudgetItem>(`/budget/items/${id}`, input)
export const deleteBudgetItem = (id: number) => del(`/budget/items/${id}`)
