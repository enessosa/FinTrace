import { Checkbox, Dialog, FormControl, Select, Stack, TextInput } from '@primer/react'
import { useState } from 'react'
import type { Account, AccountRule } from '../api/accounts'
import { RULES } from '../lib/accounts'
import ColorPicker from './ColorPicker'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface AccountDialogProps {
  account: Account
  isNew: boolean
  onClose: () => void
  /** Übernimmt die Änderung in den Entwurf, gespeichert wird erst die ganze Liste. */
  onApply: (account: Account) => void
}

function AccountDialog({ account, isNew, onClose, onApply }: AccountDialogProps) {
  const [draft, setDraft] = useState(account)
  const change = (patch: Partial<Account>) => setDraft((d) => ({ ...d, ...patch }))
  const invalid = draft.name.trim() === '' || Number.isNaN(draft.targetAmount)

  function changeRule(rule: AccountRule) {
    change({
      rule,
      targetAmount: rule === 'TARGET_AMOUNT' ? (draft.targetAmount ?? 0) : null,
      marketValued: rule === 'CONTRIBUTION' && draft.marketValued,
    })
  }

  return (
    <Dialog
      title={isNew ? 'Neues Konto' : 'Konto bearbeiten'}
      onClose={onClose}
      footerButtons={[
        { content: 'Abbrechen', onClick: onClose },
        { content: 'Übernehmen', buttonType: 'primary', onClick: () => onApply({ ...draft, name: draft.name.trim() }), disabled: invalid },
      ]}
    >
      <Stack gap="normal">
        <FormControl required>
          <FormControl.Label>Name</FormControl.Label>
          <TextInput block autoFocus maxLength={80} value={draft.name} placeholder="z. B. Tagesgeld" onChange={(e) => change({ name: e.target.value })} />
        </FormControl>
        <FormControl>
          <FormControl.Label>Farbe</FormControl.Label>
          <ColorPicker color={draft.color} onChange={(color) => change({ color })} />
        </FormControl>
        <FormControl>
          <FormControl.Label>Regel</FormControl.Label>
          <Select block value={draft.rule} onChange={(e) => changeRule(e.target.value as AccountRule)}>
            {Object.entries(RULES).map(([rule, { label }]) => (
              <Select.Option key={rule} value={rule}>
                {label}
              </Select.Option>
            ))}
          </Select>
          <FormControl.Caption>{RULES[draft.rule].caption}</FormControl.Caption>
        </FormControl>
        {draft.targetAmount !== null && (
          <FormControl>
            <FormControl.Label>Zielbetrag</FormControl.Label>
            <MoneyInput ariaLabel="Zielbetrag" value={draft.targetAmount} onChange={(targetAmount) => change({ targetAmount })} step={100} />
            {Number.isNaN(draft.targetAmount) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
          </FormControl>
        )}
        <FormControl>
          <Checkbox checked={draft.receivesIncome} onChange={(e) => change({ receivesIncome: e.target.checked })} />
          <FormControl.Label>Hier kommt das Gehalt an</FormControl.Label>
          <FormControl.Caption>Das gilt immer für genau ein Konto.</FormControl.Caption>
        </FormControl>
        <FormControl>
          <Checkbox checked={draft.directDebit} onChange={(e) => change({ directDebit: e.target.checked })} />
          <FormControl.Label>Kann direkt abgebucht werden</FormControl.Label>
          <FormControl.Caption>Ohne Haken erinnert FinTrace vor Abbuchungen ans Überweisen aufs Gehaltskonto.</FormControl.Caption>
        </FormControl>
        {draft.rule === 'CONTRIBUTION' && (
          <FormControl>
            <Checkbox checked={draft.marketValued} onChange={(e) => change({ marketValued: e.target.checked })} />
            <FormControl.Label>Wert schwankt</FormControl.Label>
            <FormControl.Caption>Zählt nicht zu „Ausgegeben“ und wächst in der Prognose mit der Rendite des neuesten Sparplans.</FormControl.Caption>
          </FormControl>
        )}
        <FormControl>
          <Checkbox checked={draft.active} onChange={(e) => change({ active: e.target.checked })} />
          <FormControl.Label>Aktiv</FormControl.Label>
          <FormControl.Caption>Stillgelegte Konten bleiben in alten Kontoständen erhalten.</FormControl.Caption>
        </FormControl>
      </Stack>
    </Dialog>
  )
}

export default AccountDialog
