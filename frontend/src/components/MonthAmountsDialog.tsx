import { Banner, Dialog, FormControl, Stack } from '@primer/react'
import { useState } from 'react'
import { describeError } from '../api/client'
import { saveMonthAmounts, type MonthPlan } from '../api/months'
import { contributionLabel, useAccounts } from '../lib/accounts'
import { addMonths, formatMonth } from '../lib/month'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface MonthAmountsDialogProps {
  plan: MonthPlan
  onClose: () => void
  onSaved: () => void
}

function MonthAmountsDialog({ plan, onClose, onSaved }: MonthAmountsDialogProps) {
  const { accounts } = useAccounts()
  const [income, setIncome] = useState(plan.income)
  const [investment, setInvestment] = useState(plan.investment)
  const [spending, setSpending] = useState(plan.spending)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const fields = [
    { label: `Gehalt von Ende ${formatMonth(addMonths(plan.month, -1))}`, value: income, set: setIncome },
    { label: contributionLabel(accounts), value: investment, set: setInvestment },
    { label: 'Ausgaben ohne Abos', value: spending, set: setSpending },
  ]
  const invalid = fields.some((f) => Number.isNaN(f.value))

  async function save() {
    if (invalid) return
    setSaving(true)
    setError(null)
    try {
      await saveMonthAmounts(plan.month, { income, investment, spending })
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={`Nur ${formatMonth(plan.month)} ändern`}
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
      </Stack>
    </Dialog>
  )
}

export default MonthAmountsDialog
