import { TextInput } from '@primer/react'
import { useState, type KeyboardEvent } from 'react'
import { formatAmount, parseAmount } from '../lib/parseAmount'
import { region } from '../lib/region'

export const INVALID_AMOUNT = 'Bitte einen gültigen Betrag eingeben, z. B. 1234,56.'

interface MoneyInputProps {
  value: number
  /** Bekommt NaN, solange die Eingabe ungültig ist – dann darf nicht gespeichert werden. */
  onChange: (value: number) => void
  suffix?: string
  step?: number
  min?: number
  max?: number
  decimals?: number
  ariaLabel?: string
  id?: string
  width?: number
}

/** parseAmount kennt kein Vorzeichen; ob negative Werte erlaubt sind, entscheidet `min`. */
function parseSigned(input: string, decimals: number): number {
  const text = input.trim()
  return text.startsWith('-') ? -parseAmount(text.slice(1), decimals) : parseAmount(text, decimals)
}

/**
 * Zahlenfeld mit Einheit. Bewusst kein type="number": Je nach Browsersprache verwirft es Komma oder
 * Punkt, ohne dass die Eingabe erkennbar ungültig wäre. Leere Eingabe wird als 0 behandelt.
 */
function MoneyInput({
  value,
  onChange,
  suffix = region().currencySymbol,
  step = 1,
  min = 0,
  max = Infinity,
  decimals = 2,
  ariaLabel,
  id,
  width,
}: MoneyInputProps) {
  // Getippter Text; gilt nur, solange der Wert nicht von außen (Regler, Planwechsel) geändert wurde.
  const [typed, setTyped] = useState<{ text: string; value: number } | null>(null)
  const text = typed && Object.is(typed.value, value) ? typed.text : formatAmount(value)

  function change(next: string) {
    const parsed = next.trim() === '' ? 0 : parseSigned(next, decimals)
    const valid = parsed >= min && parsed <= max ? parsed : NaN
    setTyped({ text: next, value: valid })
    onChange(valid)
  }

  function stepWithArrows(event: KeyboardEvent) {
    const direction = event.key === 'ArrowUp' ? 1 : event.key === 'ArrowDown' ? -1 : 0
    if (direction === 0 || Number.isNaN(value)) return
    event.preventDefault()
    setTyped(null)
    onChange(Math.min(max, Math.max(min, Number((value + direction * step).toFixed(decimals)))))
  }

  return (
    <TextInput
      id={id}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={text}
      onChange={(event) => change(event.target.value)}
      onKeyDown={stepWithArrows}
      onBlur={() => !Number.isNaN(value) && setTyped(null)}
      validationStatus={Number.isNaN(value) ? 'error' : undefined}
      trailingVisual={suffix}
      aria-label={ariaLabel}
      block={width === undefined}
      style={width ? { width } : undefined}
    />
  )
}

export default MoneyInput
