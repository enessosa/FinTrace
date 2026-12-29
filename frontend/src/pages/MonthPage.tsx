import { ChevronLeftIcon, ChevronRightIcon, PencilIcon, PlusIcon, TrashIcon } from '@primer/octicons-react'
import { Button, Checkbox, IconButton, Label, SegmentedControl, useConfirm } from '@primer/react'
import { useCallback, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  deleteMonthAmounts,
  deleteReserve,
  fetchMonthPlans,
  fetchReserves,
  totalWealth,
  updateReserve,
  type MonthPlan,
  type Reserve,
} from '../api/months'
import Box from '../components/Box'
import ErrorBanner from '../components/ErrorBanner'
import ForecastChart from '../components/ForecastChart'
import Loading from '../components/Loading'
import MonthAmountsDialog from '../components/MonthAmountsDialog'
import PageHead from '../components/PageHead'
import ReserveDialog from '../components/ReserveDialog'
import StatCard from '../components/StatCard'
import StocktakeDialog from '../components/StocktakeDialog'
import { formatEuro } from '../lib/format'
import { addMonths, formatDay, formatMonth, planningMonth, today } from '../lib/month'
import { useSettings } from '../lib/settings'
import { isOverdue } from '../lib/todos'
import { useApi } from '../lib/useApi'

/** Ab einem Jahr zählt der Endmonat mit: „1 Jahr“ reicht von Januar bis Januar. */
const RANGES = [
  { label: '6 Monate', months: 6 },
  { label: '1 Jahr', months: 13 },
  { label: '3 Jahre', months: 37 },
  { label: '5 Jahre', months: 61 },
]

type DialogState =
  | { kind: 'reserve'; reserve?: Reserve }
  | { kind: 'amounts' }
  | { kind: 'stocktake' }
  | null

const cents = (value: number) => Math.round(value * 100) / 100

function MonthPage() {
  const { settings } = useSettings()
  const [month, setMonth] = useState(() => planningMonth(settings.planningDay))
  const [range, setRange] = useState(RANGES[0].months)
  const loadPlans = useCallback(() => fetchMonthPlans(month, range), [month, range])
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
        actions={
          <div className="month-nav">
            <IconButton icon={ChevronLeftIcon} aria-label="Vorheriger Monat" onClick={() => setMonth(addMonths(month, -1))} />
            <strong aria-live="polite">{formatMonth(month)}</strong>
            <IconButton icon={ChevronRightIcon} aria-label="Nächster Monat" onClick={() => setMonth(addMonths(month, 1))} />
          </div>
        }
      />
      <ErrorBanner error={plans.error ?? reserves.error} onRetry={reloadAll} />
      <ErrorBanner error={actionError} />

      {!plan ? (
        plans.loading && <Loading />
      ) : (
        <>
          <Targets plan={plan} onStocktake={() => setDialog({ kind: 'stocktake' })} />
          <div className="grid grid--two">
            <MonthlyBox
              plan={plan}
              onEdit={() => setDialog({ kind: 'amounts' })}
              onReset={() => run(() => deleteMonthAmounts(month))}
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
            <Forecast
              plans={(plans.data ?? []).filter((p) => p.source !== 'UNKNOWN')}
              range={range}
              onRange={setRange}
              onSelect={setMonth}
            />
          </div>
        </>
      )}

      {dialog?.kind === 'reserve' && (
        <ReserveDialog reserve={dialog.reserve} startMonth={month} onClose={closeDialog} onSaved={savedDialog} />
      )}
      {dialog?.kind === 'amounts' && plan && <MonthAmountsDialog plan={plan} onClose={closeDialog} onSaved={savedDialog} />}
      {dialog?.kind === 'stocktake' && plan && <StocktakeDialog plan={plan} onClose={closeDialog} onSaved={savedDialog} />}
    </>
  )
}

/** Was am Monatsanfang auf jedem Konto sein soll und was dafür zu überweisen ist. */
function Targets({ plan, onStocktake }: { plan: MonthPlan; onStocktake: () => void }) {
  const { start, target, source } = plan
  const known = source !== 'UNKNOWN'
  const measured = source === 'MEASURED' || source === 'MEASURED_DISTRIBUTED'
  const now = (balance: number) => measured && <div>Jetzt {formatEuro(balance)}</div>

  const undistributed = source === 'MEASURED'
  const mainChange = cents(target.main - start.main)

  /** Main und Rückstellungen haben einen Bedarf, da gibt es zu viel und zu wenig. */
  const needed = (change: number, surplus = 'zu viel') =>
    change === 0 ? <Fits /> : <strong>{change < 0 ? `${formatEuro(-change)} ${surplus}` : `${formatEuro(change)} zu wenig`}</strong>
  /** Depot und Sparkonto bekommen, was geplant ist oder übrig bleibt. */
  const growing = (change: number) =>
    change === 0 ? <Fits /> : <strong>{change < 0 ? `${formatEuro(-change)} entnehmen` : `${formatEuro(change)} dazu`}</strong>

  return (
    <>
      <div className="stocktake">
        <h2 className="section-title grow">So viel soll Anfang {formatMonth(plan.month)} drauf sein</h2>
        <Button variant={known ? 'default' : 'primary'} onClick={onStocktake}>
          {measured ? 'Kontostände ändern' : 'Kontostände eintragen'}
        </Button>
      </div>
      <div className="grid grid--stats">
        <StatCard
          label="Main"
          value={formatEuro(target.main)}
          hint={
            known && (
              <>
                {now(start.main)}
                {needed(mainChange, undistributed ? 'verteilen' : 'zu viel')}
              </>
            )
          }
        />
        <StatCard
          label="Rückstellungen"
          value={formatEuro(target.reserves)}
          hint={
            known && (
              <>
                {now(start.reserves)}
                {needed(cents(target.reserves - start.reserves))}
              </>
            )
          }
        />
        <StatCard
          label="Sparkonto"
          value={`${known ? '' : '+ '}${formatEuro(target.savings)}`}
          hint={
            known && (
              <>
                {now(start.savings)}
                {growing(cents(target.savings - start.savings))}
              </>
            )
          }
        />
        <StatCard
          label="Depot"
          value={`${known ? '' : '+ '}${formatEuro(target.depot)}`}
          hint={
            known && (
              <>
                {now(start.depot)}
                {growing(cents(target.depot - start.depot))}
              </>
            )
          }
        />
      </div>
      {plan.spentBefore !== null && (
        <p>
          Im {formatMonth(addMonths(plan.month, -1))} ausgegeben: <strong>{formatEuro(plan.spentBefore)}</strong>
          {plan.plannedBefore !== null && <span className="muted"> (geplant: {formatEuro(plan.plannedBefore)})</span>}
        </p>
      )}
      {plan.shortfall > 0 && (
        <p className="text-danger">
          <strong>Es fehlen {formatEuro(plan.shortfall)}.</strong> Gehalt und Sparkonto reichen für diesen Monat nicht.
        </p>
      )}
    </>
  )
}

function Fits() {
  return <strong className="text-success">Passt</strong>
}

function SumRow({ label, value, total = false }: { label: ReactNode; value: number; total?: boolean }) {
  return (
    <div className={`box__row${total ? ' box__row--total' : ''}`}>
      <span className="grow">{label}</span>
      <span className="num">{formatEuro(value)}</span>
    </div>
  )
}

/** Aus dem Monatsbudget übernommen, für einzelne Monate änderbar. */
function MonthlyBox({ plan, onEdit, onReset }: { plan: MonthPlan; onEdit: () => void; onReset: () => void }) {
  return (
    <Box
      title={plan.amountsOnce ? 'Nur für diesen Monat' : 'Aus dem Monatsbudget'}
      actions={
        <>
          {plan.amountsOnce && (
            <Button size="small" onClick={onReset}>
              Zurücksetzen
            </Button>
          )}
          <Button size="small" leadingVisual={PencilIcon} onClick={onEdit}>
            {plan.amountsOnce ? 'Ändern' : 'Nur diesen Monat ändern'}
          </Button>
        </>
      }
    >
      <SumRow label={<Link to="/budget">Gehalt</Link>} value={plan.income} />
      <SumRow label={<Link to="/budget">Ins Depot</Link>} value={plan.investment} />
      <SumRow label={<Link to="/budget">Ausgaben</Link>} value={plan.spending} />
      <SumRow label={<Link to="/abos">Abos</Link>} value={plan.subscriptionsTotal} />
    </Box>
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
  const needed = new Map(plan.reserveMonths.map((r) => [r.id, r.needed]))
  // Was vor diesem Monat bezahlt oder fällig war und kein Geld mehr braucht, verschwindet.
  const visible = reserves.filter((r) => needed.get(r.id) || (r.paidOn?.slice(0, 7) ?? r.dueMonth ?? plan.month) >= plan.month)

  return (
    <Box
      title="Rückstellungen"
      actions={
        <Button size="small" leadingVisual={PlusIcon} onClick={onAdd}>
          Rückstellung
        </Button>
      }
    >
      {visible.length === 0 && <div className="box__empty">Noch keine Rückstellungen.</div>}
      {visible.map((r) => (
        <div className="box__row" key={r.id}>
          {!r.monthly && (
            <Checkbox checked={r.paidOn !== null} aria-label={`${r.name} bezahlt`} onChange={(e) => onPaid(r, e.target.checked)} />
          )}
          <span className="grow">
            {r.name} {isOverdue(r) && <Label variant="danger">überfällig</Label>}
            <div className="muted small">
              {describe(r)}
            </div>
          </span>
          <span className="num">{formatEuro(needed.get(r.id) ?? 0)}</span>
          <RowActions name={r.name} onEdit={() => onEdit(r)} onDelete={() => onDelete(r)} />
        </div>
      ))}
      {visible.length > 0 && <SumRow label="Soll auf Rückstellungen" value={plan.target.reserves} total />}
    </Box>
  )
}

function describe(r: Reserve): string {
  if (r.dueMonth === null) {
    if (!r.debited) return `${formatEuro(r.amount)} pro Monat, sammelt sich an`
    return r.debitDay ? `wird jeden Monat am ${r.debitDay}. abgebucht` : 'wird jeden Monat abgebucht'
  }
  return `${formatEuro(r.amount)}, fällig ${r.dueDate ? formatDay(r.dueDate) : formatMonth(r.dueMonth)}`
}

function RowActions({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  return (
    <span>
      <IconButton icon={PencilIcon} size="small" variant="invisible" aria-label={`${name} bearbeiten`} onClick={onEdit} />
      <IconButton icon={TrashIcon} size="small" variant="invisible" aria-label={`${name} löschen`} onClick={onDelete} />
    </span>
  )
}

/** Bei langen Zeiträumen nur jede sechste bzw. zwölfte Zeile, dazu immer der erste Monat, in dem Geld fehlt. */
function tableRows(plans: MonthPlan[]): MonthPlan[] {
  const step = plans.length <= 13 ? 1 : plans.length <= 37 ? 6 : 12
  const firstShortfall = plans.findIndex((p) => p.shortfall > 0)
  return plans.filter((_, i) => i % step === 0 || i === firstShortfall)
}

interface ForecastProps {
  plans: MonthPlan[]
  range: number
  onRange: (months: number) => void
  onSelect: (month: string) => void
}

function Forecast({ plans, range, onRange, onSelect }: ForecastProps) {
  if (plans.length === 0) {
    return (
      <Box title="Prognose">
        <div className="box__empty">Trag einmal deine Kontostände ein, dann siehst du hier, wie sie sich entwickeln.</div>
      </Box>
    )
  }
  const hasReturn = plans[0].depotValue !== null
  return (
    <Box title="Prognose: Kontostände am Monatsanfang">
      <div className="box__body">
        <SegmentedControl aria-label="Zeitraum der Prognose" size="small">
          {RANGES.map((r) => (
            <SegmentedControl.Button key={r.months} selected={range === r.months} onClick={() => onRange(r.months)}>
              {r.label}
            </SegmentedControl.Button>
          ))}
        </SegmentedControl>
        <div style={{ marginTop: 'var(--base-size-16)' }}>
          <ForecastChart plans={plans} />
        </div>
        {hasReturn && (
          <p className="small muted" style={{ marginBottom: 0 }}>
            Depotwert mit der erwarteten Rendite aus dem <Link to="/sparplan">Sparplan</Link>, ohne Garantie.
          </p>
        )}
      </div>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Monat</th>
              <th className="num">Main</th>
              <th className="num">Rückstellungen</th>
              <th className="num">Sparkonto</th>
              <th className="num">{hasReturn ? 'Depotwert' : 'Depot'}</th>
              <th className="num">Gesamt</th>
            </tr>
          </thead>
          <tbody>
            {tableRows(plans).map((p) => (
              <tr key={p.month}>
                <td className="month-cell">
                  <Button variant="link" onClick={() => onSelect(p.month)}>
                    {formatMonth(p.month)}
                  </Button>
                </td>
                <td className="num">
                  {formatEuro(p.target.main)}
                  {p.shortfall > 0 && <div className="small text-danger">es fehlen {formatEuro(p.shortfall)}</div>}
                </td>
                <td className="num">{formatEuro(p.target.reserves)}</td>
                <td className="num">{formatEuro(p.target.savings)}</td>
                <td className="num">{formatEuro(p.depotValue ?? p.target.depot)}</td>
                <td className="num">
                  <strong>{formatEuro(totalWealth(p))}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  )
}

export default MonthPage
