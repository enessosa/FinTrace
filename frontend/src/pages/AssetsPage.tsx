import { PencilIcon, PlusIcon, TrashIcon } from '@primer/octicons-react'
import { Button, IconButton, Label, useConfirm } from '@primer/react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { deleteAsset, fetchBalanceSheet, type Asset, type AssetKind, type BalanceSheet } from '../api/assets'
import AssetDialog from '../components/AssetDialog'
import Box from '../components/Box'
import ErrorBanner from '../components/ErrorBanner'
import Loading from '../components/Loading'
import PageHead from '../components/PageHead'
import StatCard from '../components/StatCard'
import { formatEuro, formatPercent } from '../lib/format'
import { addMonths, currentMonth, formatDay, formatMonth } from '../lib/month'
import { useApi } from '../lib/useApi'

/** Danach gilt ein Marktpreis als veraltet. */
const STALE_MONTHS = 6

const SECTIONS: { kind: AssetKind; title: string; add: string; empty: string }[] = [
  { kind: 'SELLABLE', title: 'Verkauf möglich', add: 'Sachwert', empty: 'Was könntest du verkaufen?' },
  { kind: 'KEEP', title: 'Verkauf nie', add: 'Sachwert', empty: 'Was behältst du auf jeden Fall, z. B. deinen Laptop?' },
  { kind: 'DEBT', title: 'Schulden', add: 'Schuld', empty: 'Keine Schulden eingetragen.' },
]

type DialogState = { asset?: Asset; kind: AssetKind } | null

function AssetsPage() {
  const sheet = useApi(fetchBalanceSheet)
  const confirm = useConfirm()
  const [dialog, setDialog] = useState<DialogState>(null)
  const [actionError, setActionError] = useState<unknown>(null)

  async function remove(asset: Asset) {
    const ok = await confirm({
      title: 'Wirklich löschen?',
      content: `„${asset.name}“ wird aus der Wertaufnahme entfernt.`,
      confirmButtonContent: 'Löschen',
      confirmButtonType: 'danger',
    })
    if (!ok) return
    setActionError(null)
    try {
      await deleteAsset(asset.id)
      sheet.reload()
    } catch (err) {
      setActionError(err)
    }
  }

  const s = sheet.data

  return (
    <>
      <PageHead title="Wertaufnahme" description="Was du besitzt, was du schuldest und was unterm Strich dir gehört." />
      <ErrorBanner error={sheet.error} onRetry={sheet.reload} />
      <ErrorBanner error={actionError} />

      {!s ? (
        sheet.loading && <Loading />
      ) : (
        <>
          <div className="grid grid--stats">
            <StatCard label="Reinvermögen" value={formatEuro(s.netWorth)} hint="Besitz − Schulden − Rückstellungen" tone={s.netWorth < 0 ? 'danger' : 'default'} />
            <StatCard label="Davon verfügbar" value={formatEuro(s.available)} hint="ohne Sachen, die du nie verkaufst" tone={s.available < 0 ? 'danger' : 'default'} />
            <StatCard label="Sachwerte" value={formatEuro(s.sellable + s.keep)} hint={<Change items={s.items.filter((a) => a.kind !== 'DEBT')} />} />
          </div>

          <Sheet sheet={s} />

          {SECTIONS.map((section) => (
            <AssetBox
              key={section.kind}
              {...section}
              items={s.items.filter((a) => a.kind === section.kind)}
              onAdd={() => setDialog({ kind: section.kind })}
              onEdit={(asset) => setDialog({ asset, kind: asset.kind })}
              onDelete={remove}
            />
          ))}
        </>
      )}

      {dialog && (
        <AssetDialog
          asset={dialog.asset}
          defaultKind={dialog.kind}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            sheet.reload()
          }}
        />
      )}
    </>
  )
}

/** Links, was da ist, rechts, wem es gehört. Beide Seiten ergeben dieselbe Summe. */
function Sheet({ sheet: s }: { sheet: BalanceSheet }) {
  return (
    <>
      <h2 className="section-title">Bilanz</h2>
      <div className="grid grid--two">
        <Box title="Besitz">
          {s.accounts ? (
            <>
              <Row label="Main" value={s.accounts.main} />
              <Row label="Rückstellungskonto" value={s.accounts.reserves} />
              <Row label="Sparkonto" value={s.accounts.savings} />
              <Row label="Depot" value={s.accounts.depot} />
            </>
          ) : (
            <div className="box__row">
              <span className="muted">
                Kontostände fehlen, trag sie im <Link to="/monat">Monatsplan</Link> ein.
              </span>
            </div>
          )}
          <Row label="Sachwerte, Verkauf möglich" value={s.sellable} />
          <Row label="Sachwerte, Verkauf nie" value={s.keep} />
          <Row label="Summe" value={s.total} total />
        </Box>
        <Box title="Finanziert durch">
          <Row label="Schulden" value={s.debts} />
          <Row label={<Link to="/monat">Rückstellungen</Link>} value={s.reserves} />
          <Row label="Reinvermögen" value={s.netWorth} />
          <Row label="Summe" value={s.total} total />
        </Box>
      </div>
      {s.accountsMonth && (
        <p className="small muted">Kontostände aus der Bestandsaufnahme für {formatMonth(s.accountsMonth)}, Depot zum eingetragenen Wert.</p>
      )}
    </>
  )
}

function Row({ label, value, total = false }: { label: ReactNode; value: number; total?: boolean }) {
  return (
    <div className={`box__row${total ? ' box__row--total' : ''}`}>
      <span className="grow">{label}</span>
      <span className="num">{formatEuro(value)}</span>
    </div>
  )
}

/** Marktpreis gegen Kaufpreis, nur wo der Kaufpreis bekannt ist. */
function Change({ items }: { items: Asset[] }) {
  const known = items.filter((a) => a.purchasePrice !== null)
  const paid = known.reduce((sum, a) => sum + (a.purchasePrice ?? 0), 0)
  if (paid === 0) return null
  const change = Math.round((known.reduce((sum, a) => sum + a.marketValue, 0) - paid) * 100) / 100
  const sign = change > 0 ? '+' : ''
  return (
    <>
      {sign}
      {formatEuro(change)} ({sign}
      {formatPercent((change / paid) * 100)}) seit Kauf
    </>
  )
}

interface AssetBoxProps {
  title: string
  add: string
  empty: string
  items: Asset[]
  onAdd: () => void
  onEdit: (asset: Asset) => void
  onDelete: (asset: Asset) => void
}

function AssetBox({ title, add, empty, items, onAdd, onEdit, onDelete }: AssetBoxProps) {
  const staleBefore = addMonths(currentMonth(), -STALE_MONTHS)
  return (
    <Box
      title={title}
      actions={
        <Button size="small" leadingVisual={PlusIcon} aria-label={`${add} hinzufügen: ${title}`} onClick={onAdd}>
          {add}
        </Button>
      }
    >
      {items.length === 0 && <div className="box__empty">{empty}</div>}
      {items.map((a) => (
        <div className="box__row" key={a.id}>
          <span className="grow">
            {a.name} {a.valuedOn.slice(0, 7) < staleBefore && <Label variant="attention">Wert prüfen</Label>}
            <div className="muted small">
              {a.purchasePrice !== null && <>Gekauft für {formatEuro(a.purchasePrice)} · <Change items={[a]} /> · </>}
              Stand {formatDay(a.valuedOn)}
            </div>
            {a.note && <div className="muted small">{a.note}</div>}
          </span>
          <span className="num">{formatEuro(a.marketValue)}</span>
          <span>
            <IconButton icon={PencilIcon} size="small" variant="invisible" aria-label={`${a.name} bearbeiten`} onClick={() => onEdit(a)} />
            <IconButton icon={TrashIcon} size="small" variant="invisible" aria-label={`${a.name} löschen`} onClick={() => onDelete(a)} />
          </span>
        </div>
      ))}
      {items.length > 1 && <Row label="Summe" value={items.reduce((sum, a) => sum + a.marketValue, 0)} total />}
    </Box>
  )
}

export default AssetsPage
