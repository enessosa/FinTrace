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
  const next = plan && plans.data?.[1]
  // Liegt der Stand vom Monatsende vor, zählt nur noch, ob er für den nächsten Monat reicht.
  const focus = next?.start?.salary ? next : plan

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
        description="Wie viel muss auf welchem Konto sein, und reicht das Geld dafür?"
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

      {!plan || !focus ? (
        plans.loading && <Loading />
      ) : (
        <>
          <StocktakeBar plan={plan} next={next} onOpen={() => setDialog({ kind: 'stocktake' })} />
          <AccountCards plan={focus} />
          {focus !== plan && (
            <p className="small">
              <Button variant="link" onClick={() => setMonth(focus.month)}>
                {formatMonth(focus.month)} im Detail ansehen
              </Button>
            </p>
          )}
          <div className="grid grid--two">
            <Calculation
              plan={focus}
              onEdit={() => setDialog({ kind: 'amounts' })}
              onSaveRest={() =>
                run(() =>
                  saveMonthAmounts(focus.month, {
                    income: focus.income,
                    investment: focus.investment,
                    savings: Math.round((focus.savings + focus.free) * 100) / 100,
                    spending: focus.spending,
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
      {dialog?.kind === 'stocktake' && plan && next && (
        <StocktakeDialog
          plan={plan}
          next={next}
          onClose={closeDialog}
          onSaved={savedDialog}
        />
      )}
      {dialog?.kind === 'amounts' && focus && <MonthAmountsDialog plan={focus} onClose={closeDialog} onSaved={savedDialog} />}
    </>
  )
}

function StocktakeBar({ plan, next, onOpen }: { plan: MonthPlan; next?: MonthPlan; onOpen: () => void }) {
  const atEnd = Boolean(next?.start?.salary)
  const atStart = Boolean(plan.start?.salary)
  return (
    <div className="stocktake">
      <span className="grow">
        {atEnd || atStart ? (
          <>
            <strong>Bestandsaufnahme</strong> {atEnd ? 'Ende' : 'Anfang'} {formatMonth(plan.month)} ist eingetragen.
          </>
        ) : plan.start ? (
          <>
            <strong>Hochgerechnete Stände.</strong> Für {formatMonth(plan.month)} gibt es noch keine eigene Bestandsaufnahme.
          </>
        ) : (
          <>
            <strong>Noch keine Bestandsaufnahme.</strong> Trag ein, was auf den Konten liegt, dann rechnet der Plan damit.
          </>
        )}
      </span>
      <Button onClick={onOpen}>{atEnd || atStart ? 'Stände ändern' : 'Bestand aufnehmen'}</Button>
    </div>
  )
}

/** Soll und Ist der vier Konten für einen Monat. */
function AccountCards({ plan }: { plan: MonthPlan }) {
  const { start, end } = plan
  const present = start?.salary ? 'Da sind' : 'Voraussichtlich da:'
  return (
    <>
      <h2 className="section-title">So viel muss für {formatMonth(plan.month)} drauf sein</h2>
      <div className="grid grid--stats">
        <TargetCard
          label="Main"
          target={plan.mainTarget}
          missing={plan.mainFromIncome}
          balance={start?.main}
          present={present}
          missingText={start?.salary === 'RECEIVED' ? 'Vom Gehalt hier lassen:' : undefined}
        />
        <TargetCard label="Rückstellungen" target={plan.reservesNeeded} missing={plan.reserves} balance={start?.reserves} present={present} />
        <GrowingCard label="Sparkonto" planned={plan.savings} from={start?.savings} to={end?.savings} present={present} />
        <GrowingCard label="Depot" planned={plan.investment} from={start?.depot} to={end?.depot} present={present} />
      </div>
    </>
  )
}

interface TargetCardProps {
  label: string
  target: number
  missing: number
  balance?: number
  present: string
  missingText?: string
}

/** Konto mit Bedarf: Soll, Ist und was fehlt. */
function TargetCard({ label, target, missing, balance, present, missingText }: TargetCardProps) {
  return (
    <StatCard
      label={label}
      value={formatEuro(target)}
      hint={
        balance === undefined ? (
          'Noch kein Kontostand eingetragen'
        ) : (
          <>
            {present} {formatEuro(balance)}
            <br />
            {missing <= 0 ? (
              <strong className="text-success">Reicht aus</strong>
            ) : missingText ? (
              <strong>
                {missingText} {formatEuro(missing)}
              </strong>
            ) : (
              <strong className="text-danger">Es fehlen {formatEuro(missing)}</strong>
            )}
          </>
        )
      }
    />
  )
}

/** Konto ohne Bedarf: Es wächst nur um den geplanten Betrag. */
function GrowingCard({ label, planned, from, to, present }: { label: string; planned: number; from?: number; to?: number; present: string }) {
  if (from === undefined || to === undefined) {
    return <StatCard label={label} value={`+ ${formatEuro(planned)}`} hint="kommt dazu" />
  }
  const added = Math.round((to - from) * 100) / 100
  return (
    <StatCard
      label={label}
      value={formatEuro(to)}
      hint={
        <>
          {present} {formatEuro(from)}
          <br />
          {added > 0 ? `+ ${formatEuro(added)} geplant` : <strong className="text-success">Nichts mehr zu tun</strong>}
        </>
      }
    />
  )
}

interface CalculationProps {
  plan: MonthPlan
  onEdit: () => void
  onSaveRest: () => void
}

function Calculation({ plan, onEdit, onSaveRest }: CalculationProps) {
  const distributed = plan.start?.salary === 'DISTRIBUTED'
  const mainWithoutSalary = (plan.start?.main ?? 0) - (plan.start?.salary === 'RECEIVED' ? plan.income : 0)
  const surplus = Math.max(0, mainWithoutSalary - plan.mainTarget)
  return (
    <Box
      title={`Reicht das Geld für ${formatMonth(plan.month)}?`}
      actions={
        <Button size="small" leadingVisual={PencilIcon} onClick={onEdit}>
          Beträge anpassen
        </Button>
      }
    >
      {distributed ? (
        <div className="box__row muted">
          Das Gehalt von Ende {formatMonth(addMonths(plan.month, -1))} ist schon verteilt und steckt in den Ständen.
        </div>
      ) : (
        <SumRow label={`Gehalt von Ende ${formatMonth(addMonths(plan.month, -1))}`} value={plan.income} />
      )}
      {plan.extraIncome > 0 && <SumRow label="Weitere Einnahmen" value={plan.extraIncome} />}
      {!distributed && <SumRow label="Anlage ins Depot" value={-plan.investment} />}
      <SumRow label="Rückstellungen auffüllen" value={-plan.reserves} />
      {!distributed && <SumRow label="= Rest zum Ausgeben oder Sparen" value={plan.rest} total />}
      <SumRow label="Main auffüllen" value={-plan.mainFromIncome} />
      {!distributed && <SumRow label="Sparkonto" value={-plan.savings} />}
      {surplus > 0 && <SumRow label="Mehr auf Main als nötig" value={surplus} />}
      <SumRow label="= Übrig" value={plan.free} total />
      {plan.free > 0 && (
        <div className="box__row">
          <span className="grow muted small">Das braucht kein Konto. Du kannst es ausgeben oder sparen.</span>
          {!distributed && (
            <Button size="small" onClick={onSaveRest}>
              Aufs Sparkonto einplanen
            </Button>
          )}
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
              {formatEuro(state?.needed ?? 0)}
              <div className="muted small">Rate {formatEuro(state?.contribution ?? 0)}</div>
            </span>
            <RowActions name={r.name} onEdit={() => onEdit(r)} onDelete={() => onDelete(r)} />
          </div>
        )
      })}
      {visible.length > 0 && <SumRow label="Muss auf Rückstellungen sein" value={plan.reservesNeeded} total />}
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
      {plan.spending > 0 && <SumRow label="Zum freien Ausgeben" value={-plan.spending} />}
      <SumRow label="Muss auf Main sein" value={plan.mainTarget} total />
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

/** Soll-Stand, darunter was dafür noch auf das Konto muss. */
function TargetCell({ target, missing, known }: { target: number; missing: number; known: boolean }) {
  return (
    <td className="num">
      {formatEuro(target)}
      {known && <div className="muted small">{missing > 0 ? `es fehlen ${formatEuro(missing)}` : 'reicht aus'}</div>}
    </td>
  )
}

function GrowingCell({ planned, balance }: { planned: number; balance?: number }) {
  return <td className="num">{balance === undefined ? `+ ${formatEuro(planned)}` : formatEuro(balance)}</td>
}

function Forecast({ plans, onSelect }: { plans: MonthPlan[]; onSelect: (month: string) => void }) {
  return (
    <Box title="So viel muss in den nächsten Monaten drauf sein">
      <div className="box__body">
        <ForecastChart plans={plans} />
      </div>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Monat</th>
              <th className="num">Main</th>
              <th className="num">Rückstellungen</th>
              <th className="num">Sparkonto</th>
              <th className="num">Depot</th>
              <th className="num">Übrig</th>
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
                <TargetCell target={p.mainTarget} missing={p.mainFromIncome} known={p.start !== null} />
                <TargetCell target={p.reservesNeeded} missing={p.reserves} known={p.start !== null} />
                <GrowingCell planned={p.savings} balance={p.end?.savings} />
                <GrowingCell planned={p.investment} balance={p.end?.depot} />
                <td className={`num${p.free < 0 ? ' text-danger' : ''}`}>{formatEuro(p.free)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  )
}

export default MonthPage
