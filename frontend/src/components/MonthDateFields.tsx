import { FormControl, Select, Stack, TextInput } from '@primer/react'
import { addMonths, formatMonth } from '../lib/month'

interface MonthDateFieldsProps {
  label: string
  /** erster wählbarer Monat */
  from: string
  month: string
  date: string | null
  onChange: (month: string, date: string | null) => void
}

const MONTHS_AHEAD = 60

/** Monat (Pflicht) und genaues Datum (optional). Kein type="month", weil Firefox dafür keine Auswahl hat. */
function MonthDateFields({ label, from, month, date, onChange }: MonthDateFieldsProps) {
  const months = Array.from({ length: MONTHS_AHEAD }, (_, i) => addMonths(from, i))
  if (!months.includes(month)) months.push(month)
  months.sort()

  return (
    <Stack direction="horizontal" gap="normal" wrap="wrap">
      <FormControl>
        <FormControl.Label>{label}</FormControl.Label>
        <Select value={month} onChange={(e) => onChange(e.target.value, null)}>
          {months.map((m) => (
            <Select.Option key={m} value={m}>
              {formatMonth(m)}
            </Select.Option>
          ))}
        </Select>
      </FormControl>
      <FormControl>
        <FormControl.Label>Genaues Datum (optional)</FormControl.Label>
        <TextInput
          type="date"
          value={date ?? ''}
          onChange={(e) => (e.target.value ? onChange(e.target.value.slice(0, 7), e.target.value) : onChange(month, null))}
        />
      </FormControl>
    </Stack>
  )
}

export default MonthDateFields
