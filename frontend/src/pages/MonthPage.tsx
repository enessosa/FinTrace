import { ChevronLeftIcon, ChevronRightIcon, PencilIcon, PlusIcon, TrashIcon } from '@primer/octicons-react'
import { Button, Checkbox, CounterLabel, IconButton, Label, useConfirm } from '@primer/react'
import { useCallback, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  deleteMonthEntry,
  deleteReserve,
  fetchMonthPlans,
  fetchReserves,
  saveMonthAmounts,
  updateMonthEntry,
  updateReserve,
  type MonthEntry,
  type MonthPlan,
  type Reserve,
} from '../api/months'
import Box from '../components/Box'
import ErrorBanner from '../components/ErrorBanner'
import ForecastChart from '../components/ForecastChart'
import Loading from '../components/Loading'
import MonthAmountsDialog from '../components/MonthAmountsDialog'
import MonthEntryDialog from '../components/MonthEntryDialog'
import PageHead from '../components/PageHead'
import ReserveDialog from '../components/ReserveDialog'
import StatCard from '../components/StatCard'
import StocktakeDialog from '../components/StocktakeDialog'
import { formatEuro } from '../lib/format'
import { addMonths, currentMonth, formatDay, formatMonth, today } from '../lib/month'
import { useApi } from '../lib/useApi'

const FORECAST_MONTHS = 6

type DialogState =
  | { kind: 'entry'; entry?: MonthEntry }
  | { kind: 'reserve'; reserve?: Reserve }
  | { kind: 'amounts' }
  | { kind: 'stocktake' }
  | null

function MonthPage() {
  const [month, setMonth] = useState(() => currentMonth())
  const loadPlans = useCallback(() => fetchMonthPlans(month, FORECAST_MONTHS), [month])
  const plans = useApi(loadPlans)
  const reserves = useApi(fetchReserves)
  const confirm = useConfirm()
  const [dialog, setDialog] = useState<DialogState>(null)
  const [actionError, setActionError] = useState<unknown>(null)

  // Beim Monatswechsel liegen kurz noch die Daten des alten Monats vor.
  const plan = plans.data?.[0].month === month ? plans.data[0] : undefined

  const reloadAll = () => {
    plans.reload()
    reserves.reload()
  }

  async function run(action: () => Promise<unknown>) {
    setActionError(null)
    try {
      await action()
      reloadAll()
    } catch (err) {
      setActionError(err)
    }
  }

  async function remove(name: string, action: () => Promise<unknown>) {
    const ok = await confirm({
      title: 'Wirklich löschen?',
      content: `„${name}“ wird aus dem Plan entfernt.`,
      confirmButtonContent: 'Löschen',
      confirmButtonType: 'danger',
    })
    if (ok) await run(action)
  }

  const closeDialog = () => setDialog(null)
  const savedDialog = () => {
    setDialog(null)
    reloadAll()
  }

  return (
    <>
      <PageHead
        title="Monatsplan"
        description="Was kommt rein, was geht ab und wie viel gehört auf welches Konto?"
        actions={
          <div className="month-nav">
            <IconButton icon={ChevronLeftIcon} aria-label="Vorheriger Monat" onClick={() => setMonth(addMonths(month, -1))} />
            <strong aria-live="polite">{formatMonth(month)}</strong>
            <IconButton icon={ChevronRightIcon} aria-label="Nächster Monat" onClick={() => setMonth(addMonths(month, 1))} />
            {month !== currentMonth() && <Button onClick={() => setMonth(currentMonth())}>Heute</Button>}
          </div>
        }
      />
      <ErrorBanner error={plans.error ?? reserves.error} onRetry={reloadAll} />
      <ErrorBanner error={actionError} />

      {!plan ? (
        plans.loading && <Loading />
      ) : (
        <>
          <StocktakeBar plan={plan} onOpen={() => setDialog({ kind: 'stocktake' })} />
          <AccountCards plan={plan} />
          <div className="grid grid--two">
            <Calculation
              plan={plan}
              onEdit={() => setDialog({ kind: 'amounts' })}
              onSaveRest={() =>
                run(() =>
                  saveMonthAmounts(plan.month, {
                    income: plan.income,
                    investment: plan.investment,
                    savings: Math.round((plan.savings + plan.free) * 100) / 100,
                    spending: plan.spending,
                    onward: false,
                  }),
                )
              }
            />
            <ReserveBox
              plan={plan}
              reserves={reserves.data ?? []}
              onAdd={() => setDialog({ kind: 'reserve' })}
              onEdit={(reserve) => setDialog({ kind: 'reserve', reserve })}
              onDelete={(r) => remove(r.name, () => deleteReserve(r.id))}
              onPaid={({ id, ...input }, paid) => run(() => updateReserve(id, { ...input, paidOn: paid ? today() : null }))}
            />
          </div>
          <div style={{ marginTop: 'var(--base-size-16)' }}>
            <EntryBox
              plan={plan}
              onAdd={() => setDialog({ kind: 'entry' })}
              onEdit={(entry) => setDialog({ kind: 'entry', entry })}
              onDelete={(e) => remove(e.name, () => deleteMonthEntry(e.id))}
              onDone={({ id, ...input }, done) => run(() => updateMonthEntry(id, { ...input, done }))}
            />
            <Forecast plans={plans.data ?? []} onSelect={setMonth} />
          </div>
        </>
      )}

      {dialog?.kind === 'entry' && <MonthEntryDialog entry={dialog.entry} month={month} onClose={closeDialog} onSaved={savedDialog} />}
      {dialog?.kind === 'reserve' && (
        <ReserveDialog reserve={dialog.reserve} startMonth={month} onClose={closeDialog} onSaved={savedDialog} />
      )}
      {dialog?.kind === 'stocktake' && plan && plans.data && (
        <StocktakeDialog
          plan={plan}
          next={plans.data[1]}
          onClose={closeDialog}
          onSaved={(savedMonth) => {
            savedDialog()
            setMonth(savedMonth)
          }}
        />
      )}
      {dialog?.kind === 'amounts' && plan && <MonthAmountsDialog plan={plan} onClose={closeDialog} onSaved={savedDialog} />}
    </>
  )
}

function StocktakeBar({ plan, onOpen }: { plan: MonthPlan; onOpen: () => void }) {
  return (
    <div className="stocktake">
      <span className="grow">
        {!plan.start ? (
          <>
            <strong>Noch keine Bestandsaufnahme.</strong> Trag ein, was auf den Konten liegt, dann rechnet der Plan damit.
          </>
        ) : plan.start.measured ? (
          <>
            <strong>Bestandsaufnahme</strong> zu Beginn von {formatMonth(plan.month)} ist eingetragen.
          </>
        ) : (
          <>
            <strong>Hochgerechnete Stände.</strong> Für {formatMonth(plan.month)} gibt es noch keine eigene Bestandsaufnahme.
          </>
        )}
      </span>
      <Button onClick={onOpen}>{plan.start?.measured ? 'Stände ändern' : 'Bestand aufnehmen'}</Button>
    </div>
  )
}

function AccountCards({ plan }: { plan: MonthPlan }) {
  const { start, end } = plan
  const course = (from?: number, to?: number) =>
    from === undefined || to === undefined ? undefined : `Stand ${formatEuro(from)} → ${formatEuro(to)}`
  return (
    <div className="grid grid--stats">
      <StatCard
        label="Vom Gehalt auf Main"
        value={formatEuro(plan.mainFromIncome)}
        tone={plan.free < 0 ? 'danger' : 'default'}
        hint={`Bedarf ${formatEuro(plan.mainNeeded + plan.spending)}${start ? `, vorhanden ${formatEuro(start.main)}` : ''}`}
      />
      <StatCard
        label="Auf Rückstellungen"
        value={formatEuro(plan.reserves)}
        hint={course(start?.reserves, end?.reserves) ?? `Soll-Stand am Monatsende: ${formatEuro(plan.reservesBalance)}`}
      />
      <StatCard label="Aufs Sparkonto" value={formatEuro(plan.savings)} hint={course(start?.savings, end?.savings)} />
      <StatCard label="Ins Depot" value={formatEuro(plan.investment)} hint={course(start?.depot, end?.depot)} />
    </div>
  )
}

interface CalculationProps {
  plan: MonthPlan
  onEdit: () => void
  onSaveRest: () => void
}

function Calculation({ plan, onEdit, onSaveRest }: CalculationProps) {
  return (
    <Box
      title="Rechnung"
      actions={
        <Button size="small" leadingVisual={PencilIcon} onClick={onEdit}>
          Beträge anpassen
        </Button>
      }
    >
      <SumRow label="Gehalt" value={plan.income} />
      {plan.extraIncome > 0 && <SumRow label="Weitere Einnahmen" value={plan.extraIncome} />}
      <SumRow label="Anlage ins Depot" value={-plan.investment} />
      <SumRow label="Rückstellungen" value={-plan.reserves} />
      <SumRow label="= Rest zum Ausgeben oder Sparen" value={plan.rest} total />
      {plan.start && <SumRow label="Schon auf Main" value={plan.start.main} />}
      <SumRow label="Verplante Ausgaben auf Main" value={-plan.mainNeeded} />
      {plan.spending > 0 && <SumRow label="Zum freien Ausgeben" value={-plan.spending} />}
      <SumRow label="Sparkonto" value={-plan.savings} />
      <SumRow label="= Übrig auf Main" value={plan.free} total />
      {plan.free > 0 && (
        <div className="box__row">
          <span className="grow muted small">Brauchst du das nicht auf Main, kannst du es diesen Monat sparen.</span>
          <Button size="small" onClick={onSaveRest}>
            Aufs Sparkonto einplanen
          </Button>
        </div>
      )}
      {plan.free < 0 && (
        <div className="box__row text-danger">
          Es fehlen {formatEuro(-plan.free)}. Spare weniger, verschiebe etwas oder hol den Betrag vom Sparkonto.
        </div>
      )}
    </Box>
  )
}

interface SumRowProps {
  label: ReactNode
  value: number
  total?: boolean
  /** negativer Wert ist normal und wird nicht rot */
  neutral?: boolean
}

function SumRow({ label, value, total = false, neutral = false }: SumRowProps) {
  return (
    <div className={`box__row${total ? ' box__row--total' : ''}`}>
      <span className="grow">{label}</span>
      <span className={`num${value < 0 && total && !neutral ? ' text-danger' : ''}`}>{formatEuro(value === 0 ? 0 : value)}</span>
    </div>
  )
}

interface ReserveBoxProps {
  plan: MonthPlan
  reserves: Reserve[]
  onAdd: () => void
  onEdit: (reserve: Reserve) => void
  onDelete: (reserve: Reserve) => void
  onPaid: (reserve: Reserve, paid: boolean) => void
}

function ReserveBox({ plan, reserves, onAdd, onEdit, onDelete, onPaid }: ReserveBoxProps) {
  const byId = new Map(plan.reserveMonths.map((r) => [r.id, r]))
  // Erledigtes verschwindet nach dem Monat der Zahlung, Überfälliges bleibt stehen.
  const visible = reserves.filter((r) => r.paidOn === null || r.paidOn.slice(0, 7) >= plan.month)

  return (
    <Box
      title={
        <>
          Rückstellungen <CounterLabel>{visible.length}</CounterLabel>
        </>
      }
      actions={
        <Button size="small" variant="primary" leadingVisual={PlusIcon} onClick={onAdd}>
          Rückstellung
        </Button>
      }
    >
      {visible.length === 0 && (
        <div className="box__empty">Noch nichts zurückgestellt. Trag ein, was an größeren Kosten sicher kommt.</div>
      )}
      {visible.map((r) => {
        const state = byId.get(r.id)
        const overdue = r.paidOn === null && (r.dueDate ? r.dueDate < today() : r.dueMonth < currentMonth())
        return (
          <div className="box__row" key={r.id}>
            <Checkbox checked={r.paidOn !== null} aria-label={`${r.name} bezahlt`} onChange={(e) => onPaid(r, e.target.checked)} />
            <span className="grow">
              {r.name} {overdue && <Label variant="danger">überfällig</Label>}
              {r.dueMonth === plan.month && !overdue && r.paidOn === null && <Label variant="attention">diesen Monat fällig</Label>}
              <div className="muted small">
                {formatEuro(r.amount)}, fällig {r.dueDate ? formatDay(r.dueDate) : formatMonth(r.dueMonth)}
              </div>
            </span>
            <span className="num align-right">
              {formatEuro(state?.contribution ?? 0)}
              <div className="muted small">diesen Monat</div>
            </span>
            <RowActions name={r.name} onEdit={() => onEdit(r)} onDelete={() => onDelete(r)} />
          </div>
        )
      })}
      {plan.reserves !== plan.reservesPlanned && (
        <SumRow
          label={plan.reserves < plan.reservesPlanned ? 'Liegt schon auf dem Konto' : 'Fehlt noch auf dem Konto'}
          value={Math.round((plan.reserves - plan.reservesPlanned) * 100) / 100}
        />
      )}
      {plan.reservesPayout > 0 && <SumRow label="Geht diesen Monat vom Rückstellungskonto ab" value={plan.reservesPayout} />}
    </Box>
  )
}

interface EntryBoxProps {
  plan: MonthPlan
  onAdd: () => void
  onEdit: (entry: MonthEntry) => void
  onDelete: (entry: MonthEntry) => void
  onDone: (entry: MonthEntry, done: boolean) => void
}

function EntryBox({ plan, onAdd, onEdit, onDelete, onDone }: EntryBoxProps) {
  const empty = plan.entries.length + plan.subscriptions.length + plan.fixedExpenses.length === 0
  return (
    <Box
      title="Einnahmen und Ausgaben auf Main"
      actions={
        <Button size="small" leadingVisual={PlusIcon} onClick={onAdd}>
          Posten
        </Button>
      }
    >
      {empty && <div className="box__empty">Für diesen Monat ist nichts eingetragen.</div>}
      {plan.entries.map((e) => (
        <div className="box__row" key={e.id}>
          <Checkbox checked={e.done} aria-label={`${e.name} erledigt`} onChange={(ev) => onDone(e, ev.target.checked)} />
          <span className={`grow${e.done ? ' muted' : ''}`}>
            {e.name} {e.type === 'INCOME' && <Label variant="success">Einnahme</Label>}
            {e.dueDate && <div className="muted small">{formatDay(e.dueDate)}</div>}
          </span>
          <span className="num">{formatEuro(e.type === 'INCOME' ? e.amount : -e.amount)}</span>
          <RowActions name={e.name} onEdit={() => onEdit(e)} onDelete={() => onDelete(e)} />
        </div>
      ))}
      {plan.fixedExpenses.map((f, i) => (
        <div className="box__row" key={`fixed-${i}`}>
          <span className="grow">
            {f.name}
            <div className="muted small">
              aus dem <Link to="/budget">Monatsbudget</Link>
            </div>
          </span>
          <span className="num">{formatEuro(-f.amount)}</span>
        </div>
      ))}
      {plan.subscriptions.map((s, i) => (
        <div className="box__row" key={`sub-${i}`}>
          <span className="grow">
            {s.name}
            <div className="muted small">
              <Link to="/abos">Abo</Link>, {s.date ? formatDay(s.date) : 'ohne Startdatum, Durchschnitt pro Monat'}
            </div>
          </span>
          <span className="num">{formatEuro(-s.amount)}</span>
        </div>
      ))}
      {!empty && <SumRow label="Ausgaben gesamt" value={-plan.mainNeeded} total neutral />}
      {plan.entriesTotal > 0 && <SumRow label="Davon eigene Posten, die noch offen sind" value={-plan.mainOpen} />}
    </Box>
  )
}

function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <span>
      <IconButton icon={PencilIcon} size="small" variant="invisible" aria-label={`${name} bearbeiten`} onClick={onEdit} />
      <IconButton icon={TrashIcon} size="small" variant="invisible" aria-label={`${name} löschen`} onClick={onDelete} />
    </span>
  )
}

/** Überweisung, darunter der erwartete Stand am Monatsende. */
function AccountCell({ amount, balance }: { amount: number; balance?: number }) {
  return (
    <td className="num">
      {formatEuro(amount)}
      {balance !== undefined && <div className="muted small">Stand {formatEuro(balance)}</div>}
    </td>
  )
}

function Forecast({ plans, onSelect }: { plans: MonthPlan[]; onSelect: (month: string) => void }) {
  return (
    <Box title="Prognose für die nächsten Monate">
      <div className="box__body">
        <ForecastChart plans={plans} />
      </div>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Monat</th>
              <th className="num">Bedarf auf Main</th>
              <th className="num">Vom Gehalt auf Main</th>
              <th className="num">Übrig auf Main</th>
              <th className="num">Auf Rückstellungen</th>
              <th className="num">Aufs Sparkonto</th>
              <th className="num">Ins Depot</th>
            </tr>
          </thead>
          <tbody>
            {plans.map((p) => (
              <tr key={p.month}>
                <td className="month-cell">
                  <Button variant="link" onClick={() => onSelect(p.month)}>
                    {formatMonth(p.month)}
                  </Button>
                </td>
                <td className="num">{formatEuro(p.mainNeeded + p.spending)}</td>
                <td className="num">{formatEuro(p.mainFromIncome)}</td>
                <td className={`num${p.free < 0 ? ' text-danger' : ''}`}>{formatEuro(p.free)}</td>
                <AccountCell amount={p.reserves} balance={p.end?.reserves ?? p.reservesBalance} />
                <AccountCell amount={p.savings} balance={p.end?.savings} />
                <AccountCell amount={p.investment} balance={p.end?.depot} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  )
}

export default MonthPage
