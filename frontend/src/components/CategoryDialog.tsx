import { Banner, Checkbox, Dialog, FormControl, Stack, TextInput } from '@primer/react'
import { useState } from 'react'
import { createCategory, updateCategory, type BudgetCategory } from '../api/budget'
import { describeError } from '../api/client'
import { CATEGORY_PALETTE, seriesColor } from '../lib/palette'
import ColorPicker from './ColorPicker'

interface CategoryDialogProps {
  category?: BudgetCategory
  nextSortOrder: number
  onClose: () => void
  onSaved: () => void
}

function CategoryDialog({ category, nextSortOrder, onClose, onSaved }: CategoryDialogProps) {
  const [name, setName] = useState(category?.name ?? '')
  const [color, setColor] = useState(category?.color ?? seriesColor((nextSortOrder - 1) % CATEGORY_PALETTE.length))
  const [savings, setSavings] = useState(category?.savings ?? false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function save() {
    if (name.trim() === '') return
    setSaving(true)
    setError(null)
    const input = { name: name.trim(), color, savings, sortOrder: category?.sortOrder ?? nextSortOrder }
    try {
      if (category) await updateCategory(category.id, input)
      else await createCategory(input)
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={category ? 'Kategorie bearbeiten' : 'Neue Kategorie'}
      onClose={onClose}
      footerButtons={[
        { content: 'Abbrechen', onClick: onClose },
        { content: 'Speichern', buttonType: 'primary', onClick: save, loading: saving, disabled: name.trim() === '' },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        <FormControl required>
          <FormControl.Label>Name</FormControl.Label>
          <TextInput block autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </FormControl>
        <FormControl>
          <FormControl.Label>Farbe</FormControl.Label>
          <ColorPicker color={color} onChange={setColor} />
        </FormControl>
        <FormControl>
          <Checkbox checked={savings} onChange={(e) => setSavings(e.target.checked)} />
          <FormControl.Label>Zählt zur Sparquote</FormControl.Label>
          <FormControl.Caption>z. B. für „Sparen & Investieren“</FormControl.Caption>
        </FormControl>
      </Stack>
    </Dialog>
  )
}

export default CategoryDialog
