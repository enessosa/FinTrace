import { CalendarIcon, CreditCardIcon, FlameIcon, PencilIcon, PlusIcon, TrashIcon } from '@primer/octicons-react'
import { Button, IconButton, Label, SegmentedControl, Select, Stack, useConfirm } from '@primer/react'
import { useMemo, useState } from 'react'
import { deleteSubscription, fetchSubscriptions, fetchSubscriptionSummary, type Subscription } from '../api/subscriptions'
import Box from '../components/Box'
import CategoryBars from '../components/CategoryBars'
import ErrorBanner from '../components/ErrorBanner'
import Loading from '../components/Loading'
import PageHead from '../components/PageHead'
import StatCard from '../components/StatCard'
import SubscriptionDialog from '../components/SubscriptionDialog'
import { formatEuro } from '../lib/format'
import { visibleSubscriptions, type SubscriptionFilter, type SubscriptionSort } from '../lib/sortSubscriptions'
import { CYCLE_LABELS } from '../lib/subscriptions'
import { seriesColor } from '../lib/palette'
import { useApi } from '../lib/useApi'

type DialogState = { subscription?: Subscription } | null

function SubscriptionsPage() {
  const list = useApi(fetchSubscriptions)
  const summary = useApi(fetchSubscriptionSummary)
  const confirm = useConfirm()
  const [dialog, setDialog] = useState<DialogState>(null)
  const [filter, setFilter] = useState<SubscriptionFilter>('active')
  const [sort, setSort] = useState<SubscriptionSort>('cost')
  const [actionError, setActionError] = useState<unknown>(null)

  const reloadAll = () => {
    list.reload()
    summary.reload()
  }

  const rows = useMemo(() => visibleSubscriptions(list.data ?? [], filter, sort), [list.data, filter, sort])
  const knownCategories = useMemo(
    () => [...new Set((list.data ?? []).map((s) => s.category).filter((c): c is string => !!c))].sort(),
    [list.data],
  )
  const totals = rows.reduce(
    (acc, s) => (s.active ? { monthly: acc.monthly + s.monthlyCost, yearly: acc.yearly + s.yearlyCost } : acc),
    { monthly: 0, yearly: 0 },
  )

  async function remove(s: Subscription) {
    const ok = await confirm({
      title: 'Abo löschen?',
      content: `„${s.name}“ wird gelöscht.`,
      confirmButtonContent: 'Löschen',
      confirmButtonType: 'danger',
    })
    if (!ok) return
    try {
      await deleteSubscription(s.id)
      reloadAll()
    } catch (err) {
      setActionError(err)
    }
  }

  const s = summary.data

  return (
    <>
      <PageHead
        title="Abos"
        description="Alle wiederkehrenden Kosten an einem Ort – egal ob wöchentlich, monatlich oder jährlich."
        actions={
          <Button variant="primary" leadingVisual={PlusIcon} onClick={() => setDialog({})}>
            Neues Abo
          </Button>
        }
      />
      <ErrorBanner error={list.error ?? summary.error} onRetry={reloadAll} />
      <ErrorBanner error={actionError} />

      {s && (
        <div className="grid grid--stats">
          <StatCard label="Pro Monat" icon={CalendarIcon} value={formatEuro(s.monthlyTotal)} hint="alle aktiven Abos" />
          <StatCard label="Pro Jahr" icon={CalendarIcon} value={formatEuro(s.yearlyTotal)} />
          <StatCard
            label="Aktive Abos"
            icon={CreditCardIcon}
            value={s.activeCount}
            hint={s.totalCount > s.activeCount ? `${s.totalCount - s.activeCount} pausiert` : undefined}
          />
          <StatCard
            label="Teuerstes Abo"
            icon={FlameIcon}
            value={s.mostExpensive?.name ?? '–'}
            hint={s.mostExpensive ? `${formatEuro(s.mostExpensive.yearlyCost)} pro Jahr` : undefined}
          />
        </div>
      )}

      <div className="grid grid--sidebar">
        <Box
          title="Alle Abos"
          actions={
            <Stack direction="horizontal" gap="condensed" align="center" wrap="wrap">
              <SegmentedControl aria-label="Filter" size="small" onChange={(i) => setFilter(i === 0 ? 'active' : 'all')}>
                <SegmentedControl.Button selected={filter === 'active'}>Aktiv</SegmentedControl.Button>
                <SegmentedControl.Button selected={filter === 'all'}>Alle</SegmentedControl.Button>
              </SegmentedControl>
              <Select
                size="small"
                aria-label="Sortierung"
                value={sort}
                onChange={(e) => setSort(e.target.value as SubscriptionSort)}
              >
                <Select.Option value="cost">Teuerste zuerst</Select.Option>
                <Select.Option value="name">Name</Select.Option>
              </Select>
            </Stack>
          }
        >
          {list.loading && !list.data ? (
            <Loading />
          ) : rows.length === 0 ? (
            <div className="box__empty">
              {filter === 'active' && (list.data?.length ?? 0) > 0
                ? 'Keine aktiven Abos.'
                : 'Noch keine Abos erfasst. Leg mit „Neues Abo“ los.'}
            </div>
          ) : (
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Zyklus</th>
                    <th className="num">Betrag</th>
                    <th className="num">pro Monat</th>
                    <th className="num">pro Jahr</th>
                    <th className="actions">
                      <span className="sr-only">Aktionen</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((sub) => (
                    <tr key={sub.id} className={sub.active ? undefined : 'row-muted'}>
                      <td>
                        <strong>{sub.name}</strong>{' '}
                        {sub.category && <Label variant="accent">{sub.category}</Label>}{' '}
                        {!sub.active && <Label variant="secondary">pausiert</Label>}
                        {sub.note && <div className="small muted">{sub.note}</div>}
                      </td>
                      <td>{CYCLE_LABELS[sub.billingCycle]}</td>
                      <td className="num">{formatEuro(sub.amount)}</td>
                      <td className="num">{formatEuro(sub.monthlyCost)}</td>
                      <td className="num">{formatEuro(sub.yearlyCost)}</td>
                      <td className="actions">
                        <IconButton icon={PencilIcon} size="small" variant="invisible" aria-label={`${sub.name} bearbeiten`} onClick={() => setDialog({ subscription: sub })} />
                        <IconButton icon={TrashIcon} size="small" variant="invisible" aria-label={`${sub.name} löschen`} onClick={() => remove(sub)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3}>Summe aktive</td>
                    <td className="num">{formatEuro(totals.monthly)}</td>
                    <td className="num">{formatEuro(totals.yearly)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </Box>

        <Box title="Kosten nach Kategorie" padded>
          {s && s.categories.length > 0 ? (
            <CategoryBars
              data={s.categories.map((c, i) => ({
                key: c.category,
                label: `${c.category} (${c.count})`,
                value: c.monthly,
                color: seriesColor(i),
              }))}
            />
          ) : (
            <span className="muted">Noch keine Daten.</span>
          )}
          {s && s.categories.length > 0 && <p className="small muted" style={{ marginBottom: 0 }}>Beträge pro Monat.</p>}
        </Box>
      </div>

      {dialog && (
        <SubscriptionDialog
          subscription={dialog.subscription}
          knownCategories={knownCategories}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            reloadAll()
          }}
        />
      )}
    </>
  )
}

export default SubscriptionsPage
