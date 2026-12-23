import { Banner, Dialog, FormControl, SegmentedControl, Select, Stack, TextInput, Textarea } from '@primer/react'
import { useState } from 'react'
import {
  createBudgetItem,
  updateBudgetItem,
  type BudgetCategory,
  type BudgetItem,
  type BudgetItemType,
} from '../api/budget'
import { describeError } from '../api/client'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface BudgetItemDialogProps {
  item?: BudgetItem
  defaultType: BudgetItemType
  categories: BudgetCategory[]
  onClose: () => void
  onSaved: () => void
}

function BudgetItemDialog({ item, defaultType, categories, onClose, onSaved }: BudgetItemDialogProps) {
  const [type, setType] = useState<BudgetItemType>(item?.type ?? defaultType)
  const [name, setName] = useState(item?.name ?? '')
  const [amount, setAmount] = useState(item?.amount ?? 0)
  const [categoryId, setCategoryId] = useState<number | null>(item?.categoryId ?? categories[0]?.id ?? null)
  const [note, setNote] = useState(item?.note ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const nameMissing = name.trim() === ''

  async function save() {
    if (nameMissing || Number.isNaN(amount)) return
    setSaving(true)
    setError(null)
    const input = {
      name: name.trim(),
      amount,
      type,
      categoryId: type === 'EXPENSE' ? categoryId : null,
      note: note.trim() || null,
    }
    try {
      if (item) await updateBudgetItem(item.id, input)
      else await createBudgetItem(input)
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={item ? 'Posten bearbeiten' : 'Neuer Posten'}
      onClose={onClose}
      footerButtons={[
        { content: 'Abbrechen', onClick: onClose },
        { content: 'Speichern', buttonType: 'primary', onClick: save, loading: saving, disabled: nameMissing || Number.isNaN(amount) },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        <SegmentedControl aria-label="Art des Postens" fullWidth>
          <SegmentedControl.Button selected={type === 'INCOME'} onClick={() => setType('INCOME')}>
            Einnahme
          </SegmentedControl.Button>
          <SegmentedControl.Button selected={type === 'EXPENSE'} onClick={() => setType('EXPENSE')}>
            Ausgabe
          </SegmentedControl.Button>
        </SegmentedControl>
        <FormControl required>
          <FormControl.Label>Name</FormControl.Label>
          <TextInput
            block
            autoFocus
            value={name}
            placeholder={type === 'INCOME' ? 'z. B. Gehalt' : 'z. B. Miete'}
            onChange={(e) => setName(e.target.value)}
          />
        </FormControl>
        <FormControl>
          <FormControl.Label>Betrag pro Monat</FormControl.Label>
          <MoneyInput value={amount} onChange={setAmount} step={0.01} />
          {Number.isNaN(amount) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
        </FormControl>
        {type === 'EXPENSE' && (
          <FormControl>
            <FormControl.Label>Kategorie</FormControl.Label>
            <Select
              block
              value={categoryId === null ? '' : String(categoryId)}
              onChange={(e) => setCategoryId(e.target.value === '' ? null : Number(e.target.value))}
            >
              <Select.Option value="">Ohne Kategorie</Select.Option>
              {categories.map((c) => (
                <Select.Option key={c.id} value={String(c.id)}>
                  {c.name}
                </Select.Option>
              ))}
            </Select>
          </FormControl>
        )}
        <FormControl>
          <FormControl.Label>Notiz</FormControl.Label>
          <Textarea block rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormControl>
      </Stack>
    </Dialog>
  )
}

export default BudgetItemDialog
