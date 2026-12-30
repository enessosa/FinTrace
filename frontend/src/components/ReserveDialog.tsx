import { Banner, Checkbox, Dialog, FormControl, SegmentedControl, Stack, TextInput } from '@primer/react'
import { useState } from 'react'
import { describeError } from '../api/client'
import { createReserve, updateReserve, type Reserve } from '../api/months'
import { incomeName, reserveAccount, useAccounts } from '../lib/accounts'
import { formatMoney } from '../lib/format'
import { monthsInclusive } from '../lib/month'
import AccountSelect from './AccountSelect'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'
import MonthDateFields from './MonthDateFields'

interface ReserveDialogProps {
  reserve?: Reserve
  /** Monat, ab dem eine neue Rückstellung angespart wird */
  startMonth: string
  onClose: () => void
  onSaved: () => void
}

function ReserveDialog({ reserve, startMonth, onClose, onSaved }: ReserveDialogProps) {
  const { accounts } = useAccounts()
  const start = reserve?.startMonth ?? startMonth
  const [monthly, setMonthly] = useState(reserve?.monthly ?? false)
  const [debited, setDebited] = useState(reserve?.debited ?? true)
  const [debitDay, setDebitDay] = useState(reserve?.debitDay?.toString() ?? '')
  const [name, setName] = useState(reserve?.name ?? '')
  const [amount, setAmount] = useState(reserve?.amount ?? 0)
  const [alreadySaved, setAlreadySaved] = useState(reserve?.alreadySaved ?? 0)
  const [due, setDue] = useState({ month: reserve?.dueMonth ?? start, date: reserve?.dueDate ?? null })
  const [accountId, setAccountId] = useState(reserve?.accountId ?? null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const amountsValid = amount > 0 && (monthly || alreadySaved <= amount)
  const dueValid = monthly || due.month >= start
  const dayValid = !monthly || !debited || debitDay === '' || (/^\d{1,2}$/.test(debitDay) && +debitDay >= 1 && +debitDay <= 31)
  const invalid = name.trim() === '' || !amountsValid || !dueValid || !dayValid
  const months = monthsInclusive(start, due.month)

  async function save() {
    if (invalid) return
    setSaving(true)
    setError(null)
    const input = {
      name: name.trim(),
      amount,
      alreadySaved: monthly ? 0 : alreadySaved,
      startMonth: start,
      monthly,
      debited: monthly && debited,
      debitDay: monthly && debited && debitDay !== '' ? Number(debitDay) : null,
      dueMonth: monthly ? null : due.month,
      dueDate: monthly ? null : due.date,
      paidOn: reserve?.paidOn ?? null,
      accountId,
    }
    try {
      if (reserve) await updateReserve(reserve.id, input)
      else await createReserve(input)
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={reserve ? 'Rückstellung bearbeiten' : 'Neue Rückstellung'}
      onClose={onClose}
      footerButtons={[
        { content: 'Abbrechen', onClick: onClose },
        { content: 'Speichern', buttonType: 'primary', onClick: save, loading: saving, disabled: invalid },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        <SegmentedControl aria-label="Art der Rückstellung" fullWidth>
          <SegmentedControl.Button selected={!monthly} onClick={() => setMonthly(false)}>
            Mit Fälligkeit
          </SegmentedControl.Button>
          <SegmentedControl.Button selected={monthly} onClick={() => setMonthly(true)}>
            Jeden Monat fest
          </SegmentedControl.Button>
        </SegmentedControl>
        <FormControl required>
          <FormControl.Label>Name</FormControl.Label>
          <TextInput block autoFocus value={name} placeholder={monthly ? 'z. B. Krankenversicherung' : 'z. B. Kfz-Versicherung'} onChange={(e) => setName(e.target.value)} />
        </FormControl>
        <FormControl required>
          <FormControl.Label>{monthly ? 'Betrag pro Monat' : 'Betrag'}</FormControl.Label>
          <MoneyInput ariaLabel={monthly ? 'Betrag pro Monat' : 'Betrag'} value={amount} onChange={setAmount} step={0.01} />
          {Number.isNaN(amount) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
        </FormControl>
        <AccountSelect rule="RESERVES" value={accountId} onChange={setAccountId} />
        {monthly && (
          <FormControl>
            <Checkbox checked={debited} onChange={(e) => setDebited(e.target.checked)} />
            <FormControl.Label>Wird jeden Monat abgebucht</FormControl.Label>
            <FormControl.Caption>Ohne Haken sammelt sich der Betrag Monat für Monat an.</FormControl.Caption>
          </FormControl>
        )}
        {monthly && debited && (
          <FormControl>
            <FormControl.Label>Abbuchungstag (optional)</FormControl.Label>
            <TextInput inputMode="numeric" value={debitDay} placeholder="z. B. 15" onChange={(e) => setDebitDay(e.target.value.trim())} />
            {reserveAccount(accounts, accountId)?.directDebit === false && (
              <FormControl.Caption>Vorher erinnert FinTrace daran, das Geld auf {incomeName(accounts)} zu überweisen.</FormControl.Caption>
            )}
            {!dayValid && <FormControl.Validation variant="error">Bitte einen Tag von 1 bis 31 eingeben.</FormControl.Validation>}
          </FormControl>
        )}
        {!monthly && (
          <>
            <MonthDateFields label="Fällig im" from={start} month={due.month} date={due.date} onChange={(month, date) => setDue({ month, date })} />
            <FormControl>
              <FormControl.Label>Davon schon zurückgelegt</FormControl.Label>
              <MoneyInput ariaLabel="Davon schon zurückgelegt" value={alreadySaved} onChange={setAlreadySaved} step={0.01} />
              {Number.isNaN(alreadySaved) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
              {alreadySaved > amount && <FormControl.Validation variant="error">Mehr als der Betrag selbst.</FormControl.Validation>}
            </FormControl>
            <p className="small muted" style={{ margin: 0 }} role="status">
              {!dueValid
                ? 'Die Fälligkeit liegt vor dem ersten Sparmonat.'
                : amountsValid &&
                  (months === 1
                    ? `Du legst ${formatMoney(amount - alreadySaved)} in einem Monat zurück.`
                    : `Du legst ${months} Monate lang rund ${formatMoney((amount - alreadySaved) / months)} zurück.`)}
            </p>
          </>
        )}
      </Stack>
    </Dialog>
  )
}

export default ReserveDialog
