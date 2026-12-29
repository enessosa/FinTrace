import { Banner, Dialog, FormControl, Radio, RadioGroup, Stack } from '@primer/react'
import { useState } from 'react'
import { describeError } from '../api/client'
import { saveMonthAmounts, type MonthPlan } from '../api/months'
import { addMonths, formatMonth } from '../lib/month'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface MonthAmountsDialogProps {
  plan: MonthPlan
  onClose: () => void
  onSaved: () => void
}

function MonthAmountsDialog({ plan, onClose, onSaved }: MonthAmountsDialogProps) {
  const [income, setIncome] = useState(plan.income)
  const [investment, setInvestment] = useState(plan.investment)
  const [savings, setSavings] = useState(plan.savings)
  const [spending, setSpending] = useState(plan.spending)
  // Eine Ausnahme bleibt eine Ausnahme, sonst gälte ein einmaliger Betrag plötzlich für alle Folgemonate.
  const [onward, setOnward] = useState(!plan.amountsOnce)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const fields = [
    { label: `Gehalt von Ende ${formatMonth(addMonths(plan.month, -1))}`, value: income, set: setIncome },
    { label: 'Anlage ins Depot', value: investment, set: setInvestment },
    { label: 'Aufs Sparkonto', value: savings, set: setSavings },
    { label: 'Zum freien Ausgeben auf Main', value: spending, set: setSpending },
  ]
  const invalid = fields.some((f) => Number.isNaN(f.value))

  async function save() {
    if (invalid) return
    setSaving(true)
    setError(null)
    try {
      await saveMonthAmounts(plan.month, { income, investment, savings, spending, onward })
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={`${formatMonth(plan.month)} anpassen`}
      onClose={onClose}
      footerButtons={[
        { content: 'Abbrechen', onClick: onClose },
        { content: 'Speichern', buttonType: 'primary', onClick: save, loading: saving, disabled: invalid },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        {fields.map((f) => (
          <FormControl key={f.label}>
            <FormControl.Label>{f.label}</FormControl.Label>
            <MoneyInput ariaLabel={f.label} value={f.value} onChange={f.set} step={0.01} />
            {Number.isNaN(f.value) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
          </FormControl>
        ))}
        <RadioGroup name="scope" onChange={(value) => setOnward(value === 'onward')}>
          <RadioGroup.Label>Gilt für</RadioGroup.Label>
          <FormControl>
            <Radio value="onward" defaultChecked={!plan.amountsOnce} />
            <FormControl.Label>Ab {formatMonth(plan.month)}</FormControl.Label>
          </FormControl>
          <FormControl>
            <Radio value="once" defaultChecked={plan.amountsOnce} />
            <FormControl.Label>Nur {formatMonth(plan.month)}</FormControl.Label>
          </FormControl>
        </RadioGroup>
      </Stack>
    </Dialog>
  )
}

export default MonthAmountsDialog
