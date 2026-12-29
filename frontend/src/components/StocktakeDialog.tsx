import { Banner, Dialog, FormControl, Radio, RadioGroup, Stack } from '@primer/react'
import { useState } from 'react'
import { describeError } from '../api/client'
import { deleteMonthBalance, saveMonthBalance, type MonthPlan, type SalaryState } from '../api/months'
import { addMonths, formatMonth, today } from '../lib/month'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface StocktakeDialogProps {
  plan: MonthPlan
  /** Folgemonat: Das Ende eines Monats ist der Anfang des nächsten. */
  next: MonthPlan
  onClose: () => void
  onSaved: () => void
}

const ACCOUNTS = [
  { key: 'main', label: 'Main' },
  { key: 'reserves', label: 'Rückstellungen' },
  { key: 'savings', label: 'Sparkonto' },
  { key: 'depot', label: 'Depot' },
] as const

const SALARY_STATES: { value: SalaryState; label: string; caption: string }[] = [
  { value: 'DISTRIBUTED', label: 'Schon verteilt', caption: 'Depot und Sparkonto sind überwiesen, die Stände bleiben so.' },
  { value: 'RECEIVED', label: 'Da, aber noch nicht verteilt', caption: 'Es liegt komplett auf Main.' },
  { value: 'PENDING', label: 'Noch nicht da', caption: 'Es kommt zu den Ständen noch dazu.' },
]

const LATE_IN_MONTH = 20

const amountsOf = (plan: MonthPlan) => ({
  main: plan.start?.main ?? 0,
  reserves: plan.start?.reserves ?? 0,
  savings: plan.start?.savings ?? 0,
  depot: plan.start?.depot ?? 0,
})

function StocktakeDialog({ plan, next, onClose, onSaved }: StocktakeDialogProps) {
  const [atEnd, setAtEnd] = useState(() => {
    if (next.start?.salary) return true
    const now = today()
    return !plan.start?.salary && now.startsWith(plan.month) && Number(now.slice(8)) >= LATE_IN_MONTH
  })
  const target = atEnd ? next : plan
  const [amounts, setAmounts] = useState(() => amountsOf(target))
  const [salary, setSalary] = useState<SalaryState | null>(target.start?.salary ?? null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const invalid = ACCOUNTS.some((a) => Number.isNaN(amounts[a.key]))

  function choose(end: boolean) {
    setAtEnd(end)
    setAmounts(amountsOf(end ? next : plan))
    setSalary((end ? next : plan).start?.salary ?? null)
  }

  async function run(action: () => Promise<unknown>) {
    setSaving(true)
    setError(null)
    try {
      await action()
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title="Bestandsaufnahme"
      onClose={onClose}
      footerButtons={[
        ...(target.start?.salary
          ? [{ content: 'Entfernen', buttonType: 'danger' as const, onClick: () => run(() => deleteMonthBalance(target.month)), disabled: saving }]
          : []),
        { content: 'Abbrechen', onClick: onClose },
        {
          content: 'Speichern',
          buttonType: 'primary',
          onClick: () => !invalid && salary && run(() => saveMonthBalance(target.month, { ...amounts, salary })),
          loading: saving,
          disabled: invalid || salary === null,
        },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        <RadioGroup name="moment" onChange={(value) => choose(value === 'end')}>
          <RadioGroup.Label>Wann hast du nachgesehen?</RadioGroup.Label>
          <FormControl>
            <Radio value="start" defaultChecked={!atEnd} />
            <FormControl.Label>Anfang {formatMonth(plan.month)}</FormControl.Label>
          </FormControl>
          <FormControl>
            <Radio value="end" defaultChecked={atEnd} />
            <FormControl.Label>Ende {formatMonth(plan.month)}</FormControl.Label>
          </FormControl>
        </RadioGroup>
        <p className="small muted" style={{ margin: 0 }}>
          Trag genau das ein, was gerade auf den Konten steht.
        </p>
        {ACCOUNTS.map((a) => (
          <FormControl key={a.key}>
            <FormControl.Label>{a.label}</FormControl.Label>
            <MoneyInput
              ariaLabel={a.label}
              value={amounts[a.key]}
              onChange={(value) => setAmounts((old) => ({ ...old, [a.key]: value }))}
              step={0.01}
              min={a.key === 'main' ? -Infinity : 0}
            />
            {Number.isNaN(amounts[a.key]) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
          </FormControl>
        ))}
        <RadioGroup name="salary" key={target.month} required onChange={(value) => setSalary(value as SalaryState)}>
          <RadioGroup.Label>Gehalt von Ende {formatMonth(addMonths(target.month, -1))}</RadioGroup.Label>
          {SALARY_STATES.map((s) => (
            <FormControl key={s.value}>
              <Radio value={s.value} defaultChecked={salary === s.value} />
              <FormControl.Label>{s.label}</FormControl.Label>
              <FormControl.Caption>{s.caption}</FormControl.Caption>
            </FormControl>
          ))}
        </RadioGroup>
      </Stack>
    </Dialog>
  )
}

export default StocktakeDialog
