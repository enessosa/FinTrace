import { GraphIcon, PencilIcon, PlusIcon, TrashIcon } from '@primer/octicons-react'
import { Banner, Button, FormControl, IconButton, Label, Select, Stack, TextInput, useConfirm } from '@primer/react'
import { useEffect, useState } from 'react'
import { describeError } from '../api/client'
import {
  createPlan,
  deleteEtf,
  deletePlan,
  fetchEtfs,
  fetchPlans,
  simulate,
  updatePlan,
  type Etf,
  type InvestmentPlan,
  type PlanDraft,
  type SimulationResult,
} from '../api/investment'
import AllocationEditor from '../components/AllocationEditor'
import Box from '../components/Box'
import ErrorBanner from '../components/ErrorBanner'
import EtfDialog from '../components/EtfDialog'
import Loading from '../components/Loading'
import MoneyInput from '../components/MoneyInput'
import PageHead from '../components/PageHead'
import PhaseEditor from '../components/PhaseEditor'
import SimulationChart from '../components/SimulationChart'
import StatCard from '../components/StatCard'
import { formatMoney, formatPercent } from '../lib/format'
import { DEFAULT_DRAFT, newestPlan, validateDraft } from '../lib/plan'
import { useApi } from '../lib/useApi'
import { useDebounced } from '../lib/useDebounced'

function toDraft(plan: InvestmentPlan): PlanDraft {
  const { name, initialCapital, inflationRate, allocations, phases } = plan
  return { name, initialCapital, inflationRate, allocations, phases }
}

interface SimulationState {
  result?: SimulationResult
  error: unknown
  /** Für welchen Entwurf das Ergebnis gilt. */
  forDraft?: PlanDraft
}

function InvestmentPage() {
  const etfs = useApi(fetchEtfs)
  const plans = useApi(fetchPlans)
  const confirm = useConfirm()

  const [planId, setPlanId] = useState<number | null>(null)
  const [draft, setDraft] = useState<PlanDraft>(DEFAULT_DRAFT)
  const [dirty, setDirty] = useState(false)
  const [preselected, setPreselected] = useState(false)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState<unknown>(null)
  const [etfDialog, setEtfDialog] = useState<{ etf?: Etf } | null>(null)
  const [simulation, setSimulation] = useState<SimulationState>({ error: null })

  // Beim Betreten der Seite einmalig den neuesten Plan öffnen; bereits begonnene Eingaben bleiben erhalten.
  if (!preselected && plans.data) {
    setPreselected(true)
    const newest = newestPlan(plans.data)
    if (newest && planId === null && !dirty && !saving) {
      setPlanId(newest.id)
      setDraft(toDraft(newest))
    }
  }

  const validationError = validateDraft(draft)
  const debouncedDraft = useDebounced(draft, 250)

  // jede Änderung am Entwurf simuliert neu (entprellt)
  useEffect(() => {
    if (validateDraft(debouncedDraft) !== null) return
    let active = true
    simulate(debouncedDraft).then(
      (result) => active && setSimulation({ result, error: null, forDraft: debouncedDraft }),
      (error: unknown) => active && setSimulation((s) => ({ ...s, error })),
    )
    return () => {
      active = false
    }
  }, [debouncedDraft])

  const change = (patch: Partial<PlanDraft>) => {
    setDraft((d) => ({ ...d, ...patch }))
    setDirty(true)
  }

  function selectPlan(value: string) {
    if (value === '') {
      setPlanId(null)
      setDraft(DEFAULT_DRAFT)
    } else {
      const plan = plans.data?.find((p) => p.id === Number(value))
      if (!plan) return
      setPlanId(plan.id)
      setDraft(toDraft(plan))
    }
    setDirty(false)
    setActionError(null)
  }

  async function save() {
    setSaving(true)
    setActionError(null)
    try {
      const saved = planId === null ? await createPlan(draft) : await updatePlan(planId, draft)
      setPlanId(saved.id)
      setDirty(false)
      plans.reload()
    } catch (err) {
      setActionError(err)
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (planId === null) return
    const ok = await confirm({
      title: 'Sparplan löschen?',
      content: `„${draft.name}“ wird gelöscht.`,
      confirmButtonContent: 'Löschen',
      confirmButtonType: 'danger',
    })
    if (!ok) return
    try {
      await deletePlan(planId)
      selectPlan('')
      plans.reload()
    } catch (err) {
      setActionError(err)
    }
  }

  async function removeEtf(etf: Etf) {
    const ok = await confirm({
      title: 'ETF löschen?',
      content: `„${etf.name}“ wird aus dem Katalog gelöscht. Das geht nur, wenn kein Sparplan ihn enthält.`,
      confirmButtonContent: 'Löschen',
      confirmButtonType: 'danger',
    })
    if (!ok) return
    setActionError(null)
    try {
      await deleteEtf(etf.isin)
      etfs.reload()
    } catch (err) {
      setActionError(err)
    }
  }

  const result = validationError === null ? simulation.result : undefined
  const stale = result !== undefined && simulation.forDraft !== draft
  const profit = result ? result.finalExpected - result.totalDeposits : 0

  return (
    <>
      <PageHead
        title="Sparplan"
        description="Wähle ETFs, plane deine monatlichen Raten in Phasen und sieh, wie sich dein Depot entwickeln kann."
        actions={
          <Stack direction="horizontal" gap="condensed" align="center" wrap="wrap">
            <Select aria-label="Gespeicherter Plan" value={planId === null ? '' : String(planId)} onChange={(e) => selectPlan(e.target.value)}>
              <Select.Option value="">Neuer Plan (ungespeichert)</Select.Option>
              {(plans.data ?? []).map((p) => (
                <Select.Option key={p.id} value={String(p.id)}>
                  {p.name}
                </Select.Option>
              ))}
            </Select>
            {planId !== null && (
              <Button leadingVisual={PlusIcon} onClick={() => selectPlan('')}>
                Neu
              </Button>
            )}
            <Button variant="primary" onClick={save} loading={saving} disabled={validationError !== null || draft.name.trim() === '' || (!dirty && planId !== null)}>
              {planId === null ? 'Plan speichern' : 'Änderungen speichern'}
            </Button>
            {planId !== null && (
              <Button variant="danger" leadingVisual={TrashIcon} onClick={remove}>
                Löschen
              </Button>
            )}
          </Stack>
        }
      />
      <ErrorBanner error={etfs.error ?? plans.error} onRetry={() => { etfs.reload(); plans.reload() }} />
      <ErrorBanner error={actionError} />

      <div className="grid grid--sidebar">
        <div>
          {/* Ergebnis */}
          {validationError !== null ? (
            <Banner variant="warning" title="Simulation pausiert" description={validationError} style={{ marginBottom: 'var(--base-size-16)' }} />
          ) : simulation.error !== null && simulation.error !== undefined ? (
            <Banner variant="critical" title="Simulation fehlgeschlagen" description={describeError(simulation.error)} style={{ marginBottom: 'var(--base-size-16)' }} />
          ) : null}

          {result ? (
            <>
              <div className="grid grid--stats" style={{ opacity: stale ? 0.6 : 1, transition: 'opacity .15s' }}>
                <StatCard label="Eingezahlt" value={formatMoney(result.totalDeposits, { cents: false })} hint={`über ${result.totalYears} Jahre`} />
                <StatCard
                  label="Erwarteter Endwert"
                  icon={GraphIcon}
                  value={formatMoney(result.finalExpected, { cents: false })}
                  tone="success"
                  hint={`${profit >= 0 ? '+' : ''}${formatMoney(profit, { cents: false })} Rendite`}
                />
                <StatCard
                  label="Inflationsbereinigt"
                  value={formatMoney(result.finalExpectedReal, { cents: false })}
                  hint={`Kaufkraft heute bei ${formatPercent(draft.inflationRate)} Inflation`}
                />
                <StatCard
                  label="Bandbreite (10–90 %)"
                  value={`${formatMoney(result.finalP10, { cents: false })} – ${formatMoney(result.finalP90, { cents: false })}`}
                  hint="80 % der simulierten Verläufe liegen hier"
                />
              </div>
              <Box
                title="Vermögensentwicklung"
                actions={
                  <span className="small muted">
                    Annahme: {formatPercent(result.expectedReturn)} Rendite p. a. nach Kosten, {formatPercent(result.volatility)} Volatilität
                  </span>
                }
                padded
              >
                <SimulationChart result={result} />
              </Box>
              <YearTable result={result} />
            </>
          ) : (
            validationError === null && <Loading label="Simuliere …" />
          )}
        </div>

        {/* Eingaben */}
        <div>
          <Box title="Plan" padded>
            <Stack gap="normal">
              <FormControl required>
                <FormControl.Label>Name</FormControl.Label>
                <TextInput block value={draft.name} onChange={(e) => change({ name: e.target.value })} />
              </FormControl>
              <Stack direction="horizontal" gap="normal" wrap="wrap">
                <FormControl>
                  <FormControl.Label>Startkapital</FormControl.Label>
                  <MoneyInput value={draft.initialCapital} onChange={(initialCapital) => change({ initialCapital })} step={100} />
                </FormControl>
                <FormControl>
                  <FormControl.Label>Inflation p. a.</FormControl.Label>
                  <MoneyInput value={draft.inflationRate} onChange={(inflationRate) => change({ inflationRate })} suffix="%" step={0.1} max={20} />
                </FormControl>
              </Stack>
            </Stack>
          </Box>
          <Box title="Phasen (monatliche Raten)">
            <PhaseEditor phases={draft.phases} onChange={(phases) => change({ phases })} />
          </Box>
          <Box title="ETF-Auswahl">
            {etfs.data ? (
              <AllocationEditor etfs={etfs.data} allocations={draft.allocations} onChange={(allocations) => change({ allocations })} />
            ) : (
              <Loading />
            )}
          </Box>
        </div>
      </div>

      {etfs.data && (
        <>
          <div className="stocktake" style={{ marginTop: 'var(--base-size-24)' }}>
            <h2 className="section-title grow">ETF-Katalog</h2>
            <Button leadingVisual={PlusIcon} onClick={() => setEtfDialog({})}>
              Eigener ETF
            </Button>
          </div>
          <div className="box">
            <div className="table-scroll">
              <table className="table">
                <thead>
                  <tr>
                    <th>ETF</th>
                    <th>Anlageklasse</th>
                    <th className="num">TER</th>
                    <th className="num">Rendite-Annahme</th>
                    <th className="num">Volatilität</th>
                    <th className="actions" />
                  </tr>
                </thead>
                <tbody>
                  {etfs.data.map((etf) => {
                    const inPlan = draft.allocations.some((a) => a.isin === etf.isin)
                    return (
                      <tr key={etf.isin}>
                        <td>
                          <strong>{etf.name}</strong>
                          <div className="small muted">
                            {etf.isin} · {etf.index}
                          </div>
                        </td>
                        <td>
                          <Label variant="secondary">{etf.assetClass}</Label>
                        </td>
                        <td className="num">{formatPercent(etf.ter)}</td>
                        <td className="num">{formatPercent(etf.expectedReturn)}</td>
                        <td className="num">{formatPercent(etf.volatility)}</td>
                        <td className="actions">
                          <Button
                            size="small"
                            disabled={inPlan}
                            onClick={() => change({ allocations: [...draft.allocations, { isin: etf.isin, weight: 0 }] })}
                          >
                            {inPlan ? 'Im Plan' : 'Hinzufügen'}
                          </Button>
                          <IconButton icon={PencilIcon} size="small" variant="invisible" aria-label={`${etf.name} bearbeiten`} onClick={() => setEtfDialog({ etf })} />
                          <IconButton icon={TrashIcon} size="small" variant="invisible" aria-label={`${etf.name} löschen`} disabled={inPlan} onClick={() => removeEtf(etf)} />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <p className="small muted">
            Rendite und Volatilität sind grobe langfristige Annahmen (vor Kosten) und keine Prognose. Steuern werden nicht
            berücksichtigt. Die Bandbreite stammt aus 1.000 Monte-Carlo-Verläufen.
          </p>
        </>
      )}
      {etfDialog && (
        <EtfDialog
          etf={etfDialog.etf}
          onClose={() => setEtfDialog(null)}
          onSaved={() => {
            setEtfDialog(null)
            etfs.reload()
            // neue Annahmen, also neu simulieren
            setDraft((d) => ({ ...d }))
          }}
        />
      )}
    </>
  )
}

/** Tabellarische Sicht auf die Simulation: alle 5 Jahre plus Phasenwechsel und Endjahr. */
function YearTable({ result }: { result: SimulationResult }) {
  const marks = new Set([...result.phaseBoundaries, result.totalYears])
  const rows = result.points.filter((p) => p.year > 0 && (p.year % 5 === 0 || marks.has(p.year)))
  return (
    <div className="box" style={{ marginTop: 'var(--base-size-16)' }}>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th>Jahr</th>
              <th className="num">Eingezahlt</th>
              <th className="num">Erwartet</th>
              <th className="num">Inflationsbereinigt</th>
              <th className="num">P10</th>
              <th className="num">P90</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.year}>
                <td>
                  {p.year} {result.phaseBoundaries.includes(p.year) && <Label variant="accent">Phasenwechsel</Label>}
                </td>
                <td className="num">{formatMoney(p.deposits, { cents: false })}</td>
                <td className="num">{formatMoney(p.expected, { cents: false })}</td>
                <td className="num">{formatMoney(p.expectedReal, { cents: false })}</td>
                <td className="num">{formatMoney(p.p10, { cents: false })}</td>
                <td className="num">{formatMoney(p.p90, { cents: false })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default InvestmentPage
