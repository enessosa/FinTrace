import { Banner, Checkbox, Dialog, FormControl, Select, Stack, TextInput, Textarea } from '@primer/react'
import { useState } from 'react'
import { describeError } from '../api/client'
import {
  BILLING_CYCLES,
  createSubscription,
  updateSubscription,
  type BillingCycle,
  type Subscription,
} from '../api/subscriptions'
import { formatMoney } from '../lib/format'
import { CYCLE_LABELS, monthlyCost, yearlyCost } from '../lib/subscriptions'
import AccountSelect from './AccountSelect'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface SubscriptionDialogProps {
  subscription?: Subscription
  knownCategories: string[]
  onClose: () => void
  onSaved: () => void
}

function SubscriptionDialog({ subscription, knownCategories, onClose, onSaved }: SubscriptionDialogProps) {
  const [name, setName] = useState(subscription?.name ?? '')
  const [amount, setAmount] = useState(subscription?.amount ?? 0)
  const [cycle, setCycle] = useState<BillingCycle>(subscription?.billingCycle ?? 'MONTHLY')
  const [category, setCategory] = useState(subscription?.category ?? '')
  const [startDate, setStartDate] = useState(subscription?.startDate ?? '')
  const [active, setActive] = useState(subscription?.active ?? true)
  const [note, setNote] = useState(subscription?.note ?? '')
  const [accountId, setAccountId] = useState(subscription?.accountId ?? null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function save() {
    if (name.trim() === '' || Number.isNaN(amount)) return
    setSaving(true)
    setError(null)
    const input = {
      name: name.trim(),
      amount,
      billingCycle: cycle,
      category: category.trim() || null,
      startDate: startDate || null,
      active,
      note: note.trim() || null,
      accountId,
    }
    try {
      if (subscription) await updateSubscription(subscription.id, input)
      else await createSubscription(input)
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={subscription ? 'Abo bearbeiten' : 'Neues Abo'}
      onClose={onClose}
      footerButtons={[
        { content: 'Abbrechen', onClick: onClose },
        { content: 'Speichern', buttonType: 'primary', onClick: save, loading: saving, disabled: name.trim() === '' || Number.isNaN(amount) },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        <FormControl required>
          <FormControl.Label>Name</FormControl.Label>
          <TextInput block autoFocus placeholder="z. B. Netflix" value={name} onChange={(e) => setName(e.target.value)} />
        </FormControl>
        <Stack direction="horizontal" gap="normal">
          <FormControl>
            <FormControl.Label>Betrag</FormControl.Label>
            <MoneyInput value={amount} onChange={setAmount} step={0.01} />
            {Number.isNaN(amount) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
          </FormControl>
          <FormControl>
            <FormControl.Label>Zyklus</FormControl.Label>
            <Select block value={cycle} onChange={(e) => setCycle(e.target.value as BillingCycle)}>
              {BILLING_CYCLES.map((c) => (
                <Select.Option key={c} value={c}>
                  {CYCLE_LABELS[c]}
                </Select.Option>
              ))}
            </Select>
          </FormControl>
        </Stack>
        <p className="small muted" style={{ margin: 0 }}>
          Entspricht {formatMoney(monthlyCost(amount, cycle))} pro Monat bzw. {formatMoney(yearlyCost(amount, cycle))} pro
          Jahr.
        </p>
        <FormControl>
          <FormControl.Label>Kategorie</FormControl.Label>
          <TextInput
            block
            placeholder="z. B. Streaming, Software, Sport"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            list="subscription-categories"
          />
          <datalist id="subscription-categories">
            {knownCategories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </FormControl>
        <AccountSelect rule="SPENDING" value={accountId} onChange={setAccountId} />
        <FormControl>
          <FormControl.Label>Startdatum</FormControl.Label>
          <TextInput type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </FormControl>
        <FormControl>
          <Checkbox checked={active} onChange={(e) => setActive(e.target.checked)} />
          <FormControl.Label>Aktiv</FormControl.Label>
          <FormControl.Caption>Pausierte Abos zählen nicht zu den Gesamtkosten.</FormControl.Caption>
        </FormControl>
        <FormControl>
          <FormControl.Label>Notiz</FormControl.Label>
          <Textarea block rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormControl>
      </Stack>
    </Dialog>
  )
}

export default SubscriptionDialog
