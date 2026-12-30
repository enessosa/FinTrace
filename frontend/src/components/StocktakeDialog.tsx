import { Banner, Checkbox, Dialog, FormControl, Stack } from '@primer/react'
import { useState } from 'react'
import type { Balances } from '../api/accounts'
import { describeError } from '../api/client'
import { deleteMonthBalance, saveMonthBalance, type MonthPlan } from '../api/months'
import { incomeName, shownAccounts, useAccounts } from '../lib/accounts'
import { addMonths, formatMonth } from '../lib/month'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface StocktakeDialogProps {
  plan: MonthPlan
  onClose: () => void
  onSaved: () => void
}

/** Kontostände am Ende des Vormonats, sobald das Gehalt da ist. */
function StocktakeDialog({ plan, onClose, onSaved }: StocktakeDialogProps) {
  const all = useAccounts().accounts
  const accounts = shownAccounts(all, plan.source === 'UNKNOWN' ? {} : plan.start)
  const [amounts, setAmounts] = useState<Balances>(() =>
    Object.fromEntries(accounts.map((a) => [a.id, plan.source === 'UNKNOWN' ? 0 : (plan.start[a.id] ?? 0)])),
  )
  const [distributed, setDistributed] = useState(plan.source === 'MEASURED_DISTRIBUTED')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const invalid = accounts.some((a) => Number.isNaN(amounts[a.id]))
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
          onClick: () => !invalid && run(() => saveMonthBalance(plan.month, { balances: amounts, distributed })),
          loading: saving,
          disabled: invalid,
        },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        {accounts.map((a) => (
          <FormControl key={a.id}>
            <FormControl.Label>{a.name}</FormControl.Label>
            <MoneyInput
              ariaLabel={a.name}
              value={amounts[a.id]}
              onChange={(value) => setAmounts((old) => ({ ...old, [a.id]: value }))}
              step={0.01}
              min={a.directDebit ? -Infinity : 0}
            />
            {Number.isNaN(amounts[a.id]) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
          </FormControl>
        ))}
        <FormControl>
          <Checkbox checked={distributed} onChange={(e) => setDistributed(e.target.checked)} />
          <FormControl.Label>Gehalt schon verteilt</FormControl.Label>
          <FormControl.Caption>Ohne Haken liegt das neue Gehalt noch komplett auf {incomeName(all)}.</FormControl.Caption>
        </FormControl>
      </Stack>
    </Dialog>
  )
}

export default StocktakeDialog
