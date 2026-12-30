import { ArrowDownIcon, ArrowUpIcon, PencilIcon, PlusIcon, TrashIcon } from '@primer/octicons-react'
import { Button, IconButton, Label } from '@primer/react'
import { useState } from 'react'
import { saveAccounts, type Account } from '../api/accounts'
import { RULES, useAccounts } from '../lib/accounts'
import { formatMoney } from '../lib/format'
import { CATEGORY_PALETTE } from '../lib/palette'
import AccountDialog from './AccountDialog'
import Box from './Box'
import ErrorBanner from './ErrorBanner'

function newAccount(accounts: Account[]): Account {
  return {
    id: Math.min(0, ...accounts.map((a) => a.id)) - 1,
    name: '',
    color: CATEGORY_PALETTE.find((c) => !accounts.some((a) => a.color === c)) ?? CATEGORY_PALETTE[0],
    active: true,
    rule: 'TARGET_AMOUNT',
    targetAmount: 0,
    receivesIncome: false,
    directDebit: false,
    marketValued: false,
  }
}

/** Änderungen sammeln sich in einem Entwurf, weil Regeln nur zusammen gültig sind (z. B. genau ein Gehaltskonto). */
function AccountsBox() {
  const { accounts, replace } = useAccounts()
  const [draft, setDraft] = useState<Account[]>()
  const [editing, setEditing] = useState<Account | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const rows = draft ?? accounts

  function apply(account: Account) {
    const others = rows.map((a) => (a.id !== account.id && account.receivesIncome ? { ...a, receivesIncome: false } : a))
    setDraft(others.some((a) => a.id === account.id) ? others.map((a) => (a.id === account.id ? account : a)) : [...others, account])
    setEditing(null)
  }

  function move(index: number, delta: number) {
    const next = [...rows]
    next.splice(index + delta, 0, ...next.splice(index, 1))
    setDraft(next)
  }

  function discard() {
    setDraft(undefined)
    setError(null)
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      replace(await saveAccounts(rows))
      setDraft(undefined)
    } catch (err) {
      setError(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <ErrorBanner error={error} />
      <Box
        title="Konten"
        actions={
          <>
            {draft && (
              <>
                <Button size="small" onClick={discard} disabled={saving}>
                  Verwerfen
                </Button>
                <Button size="small" variant="primary" onClick={save} loading={saving}>
                  Konten speichern
                </Button>
              </>
            )}
            <Button size="small" leadingVisual={PlusIcon} onClick={() => setEditing(newAccount(rows))}>
              Konto
            </Button>
          </>
        }
      >
        {rows.map((a, i) => (
          <div className="box__row" key={a.id}>
            <span className="swatch" style={{ background: a.color }} aria-hidden />
            <span className="grow">
              {a.name} {a.receivesIncome && <Label variant="success">Gehalt</Label>} {!a.active && <Label variant="secondary">stillgelegt</Label>}
              <div className="muted small">
                {RULES[a.rule].label}
                {a.targetAmount !== null && ` ${formatMoney(a.targetAmount)}`}
                {a.directDebit && ' · Abbuchung möglich'}
                {a.marketValued && ' · Wert schwankt'}
              </div>
            </span>
            <span>
              <IconButton icon={ArrowUpIcon} size="small" variant="invisible" aria-label={`${a.name} nach oben`} disabled={i === 0} onClick={() => move(i, -1)} />
              <IconButton icon={ArrowDownIcon} size="small" variant="invisible" aria-label={`${a.name} nach unten`} disabled={i === rows.length - 1} onClick={() => move(i, 1)} />
              <IconButton icon={PencilIcon} size="small" variant="invisible" aria-label={`${a.name} bearbeiten`} onClick={() => setEditing(a)} />
              <IconButton icon={TrashIcon} size="small" variant="invisible" aria-label={`${a.name} löschen`} onClick={() => setDraft(rows.filter((r) => r.id !== a.id))} />
            </span>
          </div>
        ))}
        {draft && (
          <div className="box__row">
            <span className="small muted" role="status">
              Noch nicht gespeichert. Regeln gelten für alle Monate, auch für vergangene.
            </span>
          </div>
        )}
      </Box>
      {editing && <AccountDialog account={editing} isNew={!rows.some((a) => a.id === editing.id)} onClose={() => setEditing(null)} onApply={apply} />}
    </>
  )
}

export default AccountsBox
