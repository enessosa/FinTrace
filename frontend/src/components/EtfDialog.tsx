import { Banner, Dialog, FormControl, Stack, TextInput } from '@primer/react'
import { useState } from 'react'
import { describeError } from '../api/client'
import { createEtf, updateEtf, type Etf } from '../api/investment'
import MoneyInput from './MoneyInput'

interface EtfDialogProps {
  etf?: Etf
  onClose: () => void
  onSaved: () => void
}

const EMPTY: Etf = { isin: '', name: '', index: '', assetClass: '', ter: 0.2, expectedReturn: 7, volatility: 15 }

const TEXTS = [
  { key: 'name', label: 'Name', placeholder: 'z. B. iShares Core MSCI World' },
  { key: 'index', label: 'Index', placeholder: 'z. B. MSCI World' },
  { key: 'assetClass', label: 'Anlageklasse', placeholder: 'z. B. Aktien Welt' },
] as const

const NUMBERS = [
  { key: 'ter', label: 'TER', min: 0, max: 10, step: 0.01 },
  { key: 'expectedReturn', label: 'Rendite-Annahme', min: -20, max: 30, step: 0.1 },
  { key: 'volatility', label: 'Volatilität', min: 0, max: 100, step: 0.5 },
] as const

function EtfDialog({ etf, onClose, onSaved }: EtfDialogProps) {
  const [draft, setDraft] = useState(etf ?? EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const change = (patch: Partial<Etf>) => setDraft((d) => ({ ...d, ...patch }))
  const isinValid = /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(draft.isin)
  const invalid = !isinValid || TEXTS.some((t) => draft[t.key].trim() === '') || NUMBERS.some((n) => Number.isNaN(draft[n.key]))

  async function save() {
    if (invalid) return
    setSaving(true)
    setError(null)
    try {
      await (etf ? updateEtf(draft) : createEtf(draft))
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={etf ? 'ETF bearbeiten' : 'Eigener ETF'}
      onClose={onClose}
      footerButtons={[
        { content: 'Abbrechen', onClick: onClose },
        { content: 'Speichern', buttonType: 'primary', onClick: save, loading: saving, disabled: invalid },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        <FormControl required disabled={etf !== undefined}>
          <FormControl.Label>ISIN</FormControl.Label>
          <TextInput block maxLength={12} value={draft.isin} placeholder="z. B. IE00B4L5Y983" onChange={(e) => change({ isin: e.target.value.trim().toUpperCase() })} />
          {draft.isin !== '' && !isinValid && <FormControl.Validation variant="error">Eine ISIN hat 12 Zeichen: Land, neun Stellen, Prüfziffer.</FormControl.Validation>}
        </FormControl>
        {TEXTS.map((t) => (
          <FormControl key={t.key} required>
            <FormControl.Label>{t.label}</FormControl.Label>
            <TextInput block maxLength={t.key === 'assetClass' ? 80 : 120} value={draft[t.key]} placeholder={t.placeholder} onChange={(e) => change({ [t.key]: e.target.value })} />
          </FormControl>
        ))}
        {NUMBERS.map((n) => (
          <FormControl key={n.key}>
            <FormControl.Label>{n.label}</FormControl.Label>
            <MoneyInput ariaLabel={n.label} suffix="%" value={draft[n.key]} onChange={(value) => change({ [n.key]: value })} min={n.min} max={n.max} step={n.step} />
            {Number.isNaN(draft[n.key]) && <FormControl.Validation variant="error">{`Bitte eine Zahl von ${n.min} bis ${n.max} eingeben.`}</FormControl.Validation>}
          </FormControl>
        ))}
        <p className="small muted" style={{ margin: 0 }}>
          Rendite und Volatilität pro Jahr, vor Kosten. Es sind Annahmen, keine Prognose.
        </p>
      </Stack>
    </Dialog>
  )
}

export default EtfDialog
