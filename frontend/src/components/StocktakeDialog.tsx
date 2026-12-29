import { Banner, Checkbox, Dialog, FormControl, Radio, RadioGroup, Stack } from '@primer/react'
import { useState } from 'react'
import { describeError } from '../api/client'
import { deleteMonthBalance, saveMonthBalance, type MonthPlan } from '../api/months'
import { formatEuro } from '../lib/format'
import { formatMonth, today } from '../lib/month'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface StocktakeDialogProps {
  plan: MonthPlan
  /** Folgemonat: Das Ende eines Monats ist der Anfang des nächsten. */
  next: MonthPlan
  onClose: () => void
  /** bekommt den Monat, zu dessen Beginn der Stand gilt */
  onSaved: (month: string) => void
}

const ACCOUNTS = [
  { key: 'main', label: 'Main' },
  { key: 'reserves', label: 'Rückstellungen' },
  { key: 'savings', label: 'Sparkonto' },
  { key: 'depot', label: 'Depot' },
] as const

const LATE_IN_MONTH = 20

const amountsOf = (plan: MonthPlan) => ({
  main: plan.start?.main ?? 0,
  reserves: plan.start?.reserves ?? 0,
  savings: plan.start?.savings ?? 0,
  depot: plan.start?.depot ?? 0,
})

function StocktakeDialog({ plan, next, onClose, onSaved }: StocktakeDialogProps) {
  const [atEnd, setAtEnd] = useState(() => {
    const now = today()
    return !plan.start?.measured && now.startsWith(plan.month) && Number(now.slice(8)) >= LATE_IN_MONTH
  })
  const target = atEnd ? next : plan
  const [amounts, setAmounts] = useState(() => amountsOf(target))
  const [salaryIncluded, setSalaryIncluded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const invalid = ACCOUNTS.some((a) => Number.isNaN(amounts[a.key]))
  const main = salaryIncluded ? Math.round((amounts.main - target.income) * 100) / 100 : amounts.main

  function choose(end: boolean) {
    setAtEnd(end)
    setAmounts(amountsOf(end ? next : plan))
    setSalaryIncluded(false)
  }

  async function run(action: () => Promise<unknown>) {
    setSaving(true)
    setError(null)
    try {
      await action()
      onSaved(target.month)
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
        ...(target.start?.measured
          ? [{ content: 'Entfernen', buttonType: 'danger' as const, onClick: () => run(() => deleteMonthBalance(target.month)), disabled: saving }]
          : []),
        { content: 'Abbrechen', onClick: onClose },
        {
          content: 'Speichern',
          buttonType: 'primary',
          onClick: () => !invalid && run(() => saveMonthBalance(target.month, { ...amounts, main })),
          loading: saving,
          disabled: invalid,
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
            <FormControl.Caption>Zählt als Anfangsstand für {formatMonth(next.month)}.</FormControl.Caption>
          </FormControl>
        </RadioGroup>
        <p className="small muted" style={{ margin: 0 }}>
          Trag die Stände ein, bevor du für {formatMonth(target.month)} etwas überweist.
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
        <FormControl>
          <Checkbox checked={salaryIncluded} onChange={(e) => setSalaryIncluded(e.target.checked)} />
          <FormControl.Label>Das Gehalt für {formatMonth(target.month)} ist schon auf Main</FormControl.Label>
          <FormControl.Caption>
            {salaryIncluded && !invalid
              ? `Gespeichert wird der Stand ohne Gehalt: ${formatEuro(main)}.`
              : `Dann werden ${formatEuro(target.income)} abgezogen, damit es nicht doppelt zählt.`}
          </FormControl.Caption>
        </FormControl>
      </Stack>
    </Dialog>
  )
}

export default StocktakeDialog
