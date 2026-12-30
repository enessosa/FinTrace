import {
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarIcon,
  CreditCardIcon,
  PencilIcon,
  PlusIcon,
  TagIcon,
  TrashIcon,
} from '@primer/octicons-react'
import { Button, CounterLabel, IconButton, Label, useConfirm } from '@primer/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  deleteBudgetItem,
  deleteCategory,
  fetchBudgetItems,
  fetchBudgetSummary,
  fetchCategories,
  type BudgetCategory,
  type BudgetItem,
  type BudgetItemType,
} from '../api/budget'
import BudgetItemDialog from '../components/BudgetItemDialog'
import Box from '../components/Box'
import CategoryBars from '../components/CategoryBars'
import CategoryDialog from '../components/CategoryDialog'
import CategoryDonut from '../components/CategoryDonut'
import ErrorBanner from '../components/ErrorBanner'
import Loading from '../components/Loading'
import PageHead from '../components/PageHead'
import StatCard from '../components/StatCard'
import { remainderName, useAccounts } from '../lib/accounts'
import { formatMoney, formatPercent } from '../lib/format'
import { useApi } from '../lib/useApi'

type ItemDialogState = { item?: BudgetItem; type: BudgetItemType } | null
type CategoryDialogState = { category?: BudgetCategory } | null

function BudgetPage() {
  const summary = useApi(fetchBudgetSummary)
  const items = useApi(fetchBudgetItems)
  const categories = useApi(fetchCategories)
  const { accounts } = useAccounts()
  const confirm = useConfirm()
  const [itemDialog, setItemDialog] = useState<ItemDialogState>(null)
  const [categoryDialog, setCategoryDialog] = useState<CategoryDialogState>(null)
  const [actionError, setActionError] = useState<unknown>(null)

  const reloadAll = () => {
    summary.reload()
    items.reload()
    categories.reload()
  }

  const categoryById = useMemo(() => new Map((categories.data ?? []).map((c) => [c.id, c])), [categories.data])
  const incomes = (items.data ?? []).filter((i) => i.type === 'INCOME')
  const expenses = (items.data ?? []).filter((i) => i.type === 'EXPENSE')

  async function removeItem(item: BudgetItem) {
    const ok = await confirm({
      title: 'Posten löschen?',
      content: `„${item.name}“ wird aus dem Plan entfernt.`,
      confirmButtonContent: 'Löschen',
      confirmButtonType: 'danger',
    })
    if (!ok) return
    try {
      await deleteBudgetItem(item.id)
      reloadAll()
    } catch (err) {
      setActionError(err)
    }
  }

  async function removeCategory(category: BudgetCategory) {
    const ok = await confirm({
      title: 'Kategorie löschen?',
      content: `„${category.name}“ wird gelöscht. Das geht nur, wenn keine Posten mehr darin sind.`,
      confirmButtonContent: 'Löschen',
      confirmButtonType: 'danger',
    })
    if (!ok) return
    try {
      await deleteCategory(category.id)
      reloadAll()
    } catch (err) {
      setActionError(err)
    }
  }

  const s = summary.data
  const automatic = s
    ? [
        { to: '/abos', label: 'Abos', icon: CreditCardIcon, amount: s.subscriptionsMonthly },
        { to: '/monat', label: 'Feste Rücklagen', icon: CalendarIcon, amount: s.reservesMonthly },
      ].filter((a) => a.amount > 0)
    : []
  const error = summary.error ?? items.error ?? categories.error

  return (
    <>
      <PageHead
        title="Monatsbudget"
        description="Dein allgemeiner Plan für jeden Monat. Der Monatsplan übernimmt ihn."
        actions={
          <Button variant="primary" leadingVisual={PlusIcon} onClick={() => setItemDialog({ type: 'EXPENSE' })}>
            Neuer Posten
          </Button>
        }
      />
      <ErrorBanner error={error} onRetry={reloadAll} />
      <ErrorBanner error={actionError} />

      {!s ? (
        summary.loading && <Loading />
      ) : (
        <>
          <div className="grid grid--stats">
            <StatCard label="Einnahmen" icon={ArrowDownIcon} value={formatMoney(s.totalIncome)} hint="pro Monat" />
            <StatCard
              label="Geplante Ausgaben"
              icon={ArrowUpIcon}
              value={formatMoney(s.totalExpenses)}
              hint="mit Abos und festen Rücklagen"
            />
            <StatCard
              label="Noch frei"
              value={formatMoney(s.remaining)}
              tone={s.remaining < 0 ? 'danger' : 'success'}
              hint={s.remaining < 0 ? 'Du planst mehr aus, als reinkommt' : `bleibt für ${remainderName(accounts)}`}
            />
            <StatCard label="Sparquote" value={formatPercent(s.savingsRate)} hint="Spar-Kategorien ÷ Einnahmen" />
          </div>

          <Box title="Verplant" padded>
            <div
              className="meter"
              role="meter"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(s.plannedShare, 100)}
              aria-label="Anteil der verplanten Einnahmen"
            >
              <div
                className={`meter__fill${s.plannedShare > 100 ? ' meter__fill--over' : ''}`}
                style={{ width: `${Math.min(s.plannedShare, 100)}%` }}
              />
            </div>
            <p className="small muted" style={{ marginBottom: 0 }}>
              {formatPercent(s.plannedShare)} der Einnahmen sind verplant.
            </p>
          </Box>

          <div className="grid grid--two" style={{ marginTop: 'var(--base-size-16)' }}>
            <Box title="Ausgaben nach Kategorie" padded>
              <CategoryDonut
                total={s.totalExpenses}
                data={s.categories.map((c) => ({
                  key: c.id === null ? c.name : String(c.id),
                  label: c.name,
                  value: c.amount,
                  color: c.color,
                  share: c.share,
                }))}
              />
            </Box>
            <Box title="Kategorien im Vergleich" padded>
              <CategoryBars
                data={s.categories.map((c) => ({
                  key: c.id === null ? c.name : String(c.id),
                  label: c.name,
                  value: c.amount,
                  color: c.color,
                  share: c.share,
                }))}
              />
            </Box>
          </div>
        </>
      )}

      <div className="grid grid--sidebar" style={{ marginTop: 'var(--base-size-24)' }}>
        <div>
          <Box
            title={
              <>
                Einnahmen <CounterLabel>{incomes.length}</CounterLabel>
              </>
            }
            actions={
              <Button size="small" leadingVisual={PlusIcon} onClick={() => setItemDialog({ type: 'INCOME' })}>
                Einnahme
              </Button>
            }
          >
            {incomes.length === 0 ? (
              <div className="box__empty">Noch keine Einnahmen – trag z. B. dein Gehalt ein.</div>
            ) : (
              incomes.map((item) => (
                <ItemRow key={item.id} item={item} onEdit={() => setItemDialog({ item, type: item.type })} onDelete={() => removeItem(item)} />
              ))
            )}
          </Box>

          <Box
            title={
              <>
                Ausgaben <CounterLabel>{expenses.length}</CounterLabel>
              </>
            }
            actions={
              <Button size="small" leadingVisual={PlusIcon} onClick={() => setItemDialog({ type: 'EXPENSE' })}>
                Ausgabe
              </Button>
            }
          >
            {expenses.length === 0 && automatic.length === 0 ? (
              <div className="box__empty">Noch keine Ausgaben geplant.</div>
            ) : (
              <>
                {expenses
                  .slice()
                  .sort((a, b) => (categoryById.get(a.categoryId ?? -1)?.sortOrder ?? 99) - (categoryById.get(b.categoryId ?? -1)?.sortOrder ?? 99))
                  .map((item) => (
                    <ItemRow
                      key={item.id}
                      item={item}
                      category={item.categoryId === null ? undefined : categoryById.get(item.categoryId)}
                      onEdit={() => setItemDialog({ item, type: item.type })}
                      onDelete={() => removeItem(item)}
                    />
                  ))}
                {automatic.map((a) => (
                  <div className="box__row" key={a.label}>
                    <a.icon className="muted" />
                    <span className="grow">
                      <Link to={a.to}>{a.label}</Link> <Label variant="secondary">automatisch</Label>
                    </span>
                    <span className="num">{formatMoney(a.amount)}</span>
                    <span style={{ width: 64 }} />
                  </div>
                ))}
              </>
            )}
          </Box>
        </div>

        <Box
          title={
            <>
              <TagIcon /> Kategorien
            </>
          }
          actions={
            <Button size="small" leadingVisual={PlusIcon} onClick={() => setCategoryDialog({})}>
              Neu
            </Button>
          }
        >
          {(categories.data ?? []).map((c) => (
            <div className="box__row" key={c.id}>
              <span className="swatch" style={{ background: c.color }} aria-hidden />
              <span className="grow">
                {c.name} {c.savings && <Label variant="success">Sparen</Label>}
              </span>
              <IconButton icon={PencilIcon} size="small" variant="invisible" aria-label={`${c.name} bearbeiten`} onClick={() => setCategoryDialog({ category: c })} />
              <IconButton icon={TrashIcon} size="small" variant="invisible" aria-label={`${c.name} löschen`} onClick={() => removeCategory(c)} />
            </div>
          ))}
        </Box>
      </div>

      {itemDialog && (
        <BudgetItemDialog
          item={itemDialog.item}
          defaultType={itemDialog.type}
          categories={categories.data ?? []}
          onClose={() => setItemDialog(null)}
          onSaved={() => {
            setItemDialog(null)
            reloadAll()
          }}
        />
      )}
      {categoryDialog && (
        <CategoryDialog
          category={categoryDialog.category}
          nextSortOrder={(categories.data ?? []).reduce((max, c) => Math.max(max, c.sortOrder), 0) + 1}
          onClose={() => setCategoryDialog(null)}
          onSaved={() => {
            setCategoryDialog(null)
            reloadAll()
          }}
        />
      )}
    </>
  )
}

interface ItemRowProps {
  item: BudgetItem
  category?: BudgetCategory
  onEdit: () => void
  onDelete: () => void
}

function ItemRow({ item, category, onEdit, onDelete }: ItemRowProps) {
  return (
    <div className="box__row">
      {item.type === 'EXPENSE' ? (
        <span className="swatch" style={{ background: category?.color ?? 'var(--fgColor-muted)' }} aria-hidden />
      ) : (
        <ArrowDownIcon className="text-success" />
      )}
      <span className="grow">
        {item.name}
        {item.type === 'EXPENSE' && <span className="muted small"> · {category?.name ?? 'Ohne Kategorie'}</span>}
        {item.note && <div className="muted small">{item.note}</div>}
      </span>
      <span className="num">{formatMoney(item.amount)}</span>
      <IconButton icon={PencilIcon} size="small" variant="invisible" aria-label={`${item.name} bearbeiten`} onClick={onEdit} />
      <IconButton icon={TrashIcon} size="small" variant="invisible" aria-label={`${item.name} löschen`} onClick={onDelete} />
    </div>
  )
}

export default BudgetPage
