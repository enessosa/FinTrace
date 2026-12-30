import { FormControl, Select } from '@primer/react'
import type { AccountRule } from '../api/accounts'
import { accountsWithRule, useAccounts } from '../lib/accounts'

interface AccountSelectProps {
  rule: AccountRule
  value: number | null
  onChange: (accountId: number | null) => void
}

/** Erscheint nur, wenn es bei dieser Regel etwas auszuwählen gibt. */
function AccountSelect({ rule, value, onChange }: AccountSelectProps) {
  const options = accountsWithRule(useAccounts().accounts, rule)
  if (options.length < 2) return null
  return (
    <FormControl>
      <FormControl.Label>Konto</FormControl.Label>
      <Select block value={value === null ? '' : String(value)} onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}>
        <Select.Option value="">{`Standard (${options[0].name})`}</Select.Option>
        {options.map((a) => (
          <Select.Option key={a.id} value={String(a.id)}>
            {a.name}
          </Select.Option>
        ))}
      </Select>
    </FormControl>
  )
}

export default AccountSelect
