import { Banner, Checkbox, Dialog, FormControl, Stack } from '@primer/react'
import { useState } from 'react'
import { describeError } from '../api/client'
import { deleteMonthBalance, saveMonthBalance, type MonthPlan } from '../api/months'
import { addMonths, formatMonth } from '../lib/month'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface StocktakeDialogProps {
  plan: MonthPlan
  onClose: () => void
  onSaved: () => void
}

const ACCOUNTS = [
  { key: 'main', label: 'Main' },
  { key: 'reserves', label: 'Rückstellungen' },
  { key: 'savings', label: 'Sparkonto' },
  { key: 'depot', label: 'Depot' },
] as const

const EMPTY = { main: 0, reserves: 0, savings: 0, depot: 0 }

/** Kontostände am Ende des Vormonats, sobald das Gehalt da ist. */
function StocktakeDialog({ plan, onClose, onSaved }: StocktakeDialogProps) {
  const [amounts, setAmounts] = useState(plan.source === 'UNKNOWN' ? EMPTY : plan.start)
  const [distributed, setDistributed] = useState(plan.source === 'MEASURED_DISTRIBUTED')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const invalid = ACCOUNTS.some((a) => Number.isNaN(amounts[a.key]))
  const measured = plan.source === 'MEASURED' || plan.source === 'MEASURED_DISTRIBUTED'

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
      title={`Kontostände Ende ${formatMonth(addMonths(plan.month, -1))}`}
      onClose={onClose}
      footerButtons={[
        ...(measured
          ? [{ content: 'Entfernen', buttonType: 'danger' as const, onClick: () => run(() => deleteMonthBalance(plan.month)), disabled: saving }]
          : []),
        { content: 'Abbrechen', onClick: onClose },
        {
          content: 'Speichern',
          buttonType: 'primary',
          onClick: () => !invalid && run(() => saveMonthBalance(plan.month, { ...amounts, distributed })),
          loading: saving,
          disabled: invalid,
        },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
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
          <Checkbox checked={distributed} onChange={(e) => setDistributed(e.target.checked)} />
          <FormControl.Label>Gehalt schon verteilt</FormControl.Label>
          <FormControl.Caption>Ohne Haken liegt das neue Gehalt noch komplett auf Main.</FormControl.Caption>
        </FormControl>
      </Stack>
    </Dialog>
  )
}

export default StocktakeDialog
