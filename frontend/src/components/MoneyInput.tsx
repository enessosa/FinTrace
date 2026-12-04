import { TextInput } from '@primer/react'

interface MoneyInputProps {
  value: number
  onChange: (value: number) => void
  suffix?: string
  step?: number
  min?: number
  max?: number
  ariaLabel?: string
  id?: string
  width?: number
}

/** Zahlenfeld mit Einheit; leere Eingabe wird als 0 behandelt. */
function MoneyInput({ value, onChange, suffix = '€', step = 1, min = 0, max, ariaLabel, id, width }: MoneyInputProps) {
  return (
    <TextInput
      id={id}
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      max={max}
      value={Number.isFinite(value) ? String(value) : ''}
      onChange={(event) => {
        const parsed = Number.parseFloat(event.target.value)
        onChange(Number.isFinite(parsed) ? parsed : 0)
      }}
      trailingVisual={suffix}
      aria-label={ariaLabel}
      block={width === undefined}
      style={width ? { width } : undefined}
    />
  )
}

export default MoneyInput
