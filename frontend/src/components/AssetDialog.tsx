import { Banner, Checkbox, Dialog, FormControl, SegmentedControl, Stack, TextInput, Textarea } from '@primer/react'
import { useState } from 'react'
import { createAsset, updateAsset, type Asset, type AssetKind } from '../api/assets'
import { describeError } from '../api/client'
import { today } from '../lib/month'
import MoneyInput, { INVALID_AMOUNT } from './MoneyInput'

interface AssetDialogProps {
  asset?: Asset
  defaultKind: AssetKind
  onClose: () => void
  onSaved: () => void
}

function AssetDialog({ asset, defaultKind, onClose, onSaved }: AssetDialogProps) {
  const [kind, setKind] = useState(asset?.kind ?? defaultKind)
  const [name, setName] = useState(asset?.name ?? '')
  const [purchasePrice, setPurchasePrice] = useState(asset?.purchasePrice ?? 0)
  const [priceKnown, setPriceKnown] = useState(asset ? asset.purchasePrice !== null : true)
  const [marketValue, setMarketValue] = useState(asset?.marketValue ?? 0)
  const [valuedOn, setValuedOn] = useState(asset?.valuedOn ?? today())
  const [note, setNote] = useState(asset?.note ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const debt = kind === 'DEBT'
  const withPrice = !debt && priceKnown
  const invalid = name.trim() === '' || Number.isNaN(marketValue) || (withPrice && Number.isNaN(purchasePrice)) || valuedOn === ''
  const valueLabel = debt ? 'Offener Betrag' : 'Marktpreis heute'
  const thing = debt ? 'Schuld' : 'Sachwert'

  function changeValue(value: number) {
    setMarketValue(value)
    setValuedOn(today())
  }

  async function save() {
    if (invalid) return
    setSaving(true)
    setError(null)
    const input = { name: name.trim(), kind, purchasePrice: withPrice ? purchasePrice : null, marketValue, valuedOn, note: note.trim() || null }
    try {
      if (asset) await updateAsset(asset.id, input)
      else await createAsset(input)
      onSaved()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <Dialog
      title={asset ? `${thing} bearbeiten` : `${thing} hinzufügen`}
      onClose={onClose}
      footerButtons={[
        { content: 'Abbrechen', onClick: onClose },
        { content: 'Speichern', buttonType: 'primary', onClick: save, loading: saving, disabled: invalid },
      ]}
    >
      <Stack gap="normal">
        {error !== null && <Banner variant="critical" title="Fehler" hideTitle description={describeError(error)} />}
        {!debt && (
          <SegmentedControl aria-label="Verkauf" fullWidth>
            <SegmentedControl.Button selected={kind === 'SELLABLE'} onClick={() => setKind('SELLABLE')}>
              Verkauf möglich
            </SegmentedControl.Button>
            <SegmentedControl.Button selected={kind === 'KEEP'} onClick={() => setKind('KEEP')}>
              Verkauf nie
            </SegmentedControl.Button>
          </SegmentedControl>
        )}
        <FormControl required>
          <FormControl.Label>Name</FormControl.Label>
          <TextInput block autoFocus value={name} placeholder={debt ? 'z. B. Privatkredit' : 'z. B. Laptop'} onChange={(e) => setName(e.target.value)} />
        </FormControl>
        {withPrice && (
          <FormControl>
            <FormControl.Label>Kaufpreis</FormControl.Label>
            <MoneyInput ariaLabel="Kaufpreis" value={purchasePrice} onChange={setPurchasePrice} step={0.01} />
            {Number.isNaN(purchasePrice) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
          </FormControl>
        )}
        {!debt && (
          <FormControl>
            <Checkbox checked={!priceKnown} onChange={(e) => setPriceKnown(!e.target.checked)} />
            <FormControl.Label>Kaufpreis unbekannt</FormControl.Label>
          </FormControl>
        )}
        <FormControl>
          <FormControl.Label>{valueLabel}</FormControl.Label>
          <MoneyInput ariaLabel={valueLabel} value={marketValue} onChange={changeValue} step={0.01} />
          {Number.isNaN(marketValue) && <FormControl.Validation variant="error">{INVALID_AMOUNT}</FormControl.Validation>}
          {!debt && <FormControl.Caption>Was du gebraucht dafür bekommen würdest.</FormControl.Caption>}
        </FormControl>
        <FormControl required>
          <FormControl.Label>Stand vom</FormControl.Label>
          <TextInput type="date" value={valuedOn} onChange={(e) => setValuedOn(e.target.value)} />
        </FormControl>
        <FormControl>
          <FormControl.Label>Notiz</FormControl.Label>
          <Textarea block rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormControl>
      </Stack>
    </Dialog>
  )
}

export default AssetDialog
