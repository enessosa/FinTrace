import { Banner, Checkbox, Dialog, FormControl, SegmentedControl, Stack, TextInput } from '@primer/react'
import { useState } from 'react'
import type { BudgetItemType } from '../api/budget'
import { describeError } from '../api/client'
import { createMonthEntry, updateMonthEntry, type MonthEntry } from '../api/months'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'
import MonthDateFields from './MonthDateFields'

interface MonthEntryDialogProps {
  entry?: MonthEntry
  month: string
  onClose: () => void
  onSaved: () => void
}

function MonthEntryDialog({ entry, month, onClose, onSaved }: MonthEntryDialogProps) {
  const [type, setType] = useState<BudgetItemType>(entry?.type ?? 'EXPENSE')
  const [name, setName] = useState(entry?.name ?? '')
  const [amount, setAmount] = useState(entry?.amount ?? 0)
  const [due, setDue] = useState({ month: entry?.month ?? month, date: entry?.dueDate ?? null })
  const [done, setDone] = useState(entry?.done ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const invalid = name.trim() === '' || Number.isNaN(amount)

  async function save() {
    if (invalid) return
    setSaving(true)
    setError(null)
    const input = { name: name.trim(), amount, type, month: due.month, dueDate: due.date, done }
    try {
      if (entry) await updateMonthEntry(entry.id, input)
      else await createMonthEntry(input)
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={entry ? 'Posten bearbeiten' : 'Neuer Posten'}
      onClose={onClose}
      footerButtons={[
        { content: 'Abbrechen', onClick: onClose },
        { content: 'Speichern', buttonType: 'primary', onClick: save, loading: saving, disabled: invalid },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        <SegmentedControl aria-label="Art des Postens" fullWidth>
          <SegmentedControl.Button selected={type === 'EXPENSE'} onClick={() => setType('EXPENSE')}>
            Ausgabe
          </SegmentedControl.Button>
          <SegmentedControl.Button selected={type === 'INCOME'} onClick={() => setType('INCOME')}>
            Einnahme
          </SegmentedControl.Button>
        </SegmentedControl>
        <FormControl required>
          <FormControl.Label>Name</FormControl.Label>
          <TextInput
            block
            autoFocus
            value={name}
            placeholder={type === 'INCOME' ? 'z. B. Steuererstattung' : 'z. B. Zahnarzt'}
            onChange={(e) => setName(e.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControl.Label>Betrag</FormControl.Label>
          <MoneyInput ariaLabel="Betrag" value={amount} onChange={setAmount} step={0.01} />
          {Number.isNaN(amount) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
        </FormControl>
        <MonthDateFields label="Monat" from={month} month={due.month} date={due.date} onChange={(m, date) => setDue({ month: m, date })} />
        <FormControl>
          <Checkbox checked={done} onChange={(e) => setDone(e.target.checked)} />
          <FormControl.Label>{type === 'INCOME' ? 'Schon eingegangen' : 'Schon bezahlt'}</FormControl.Label>
        </FormControl>
      </Stack>
    </Dialog>
  )
}

export default MonthEntryDialog
