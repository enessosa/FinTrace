import { region } from './region'

/**
 * Liest eine Zahl mit Komma oder Punkt als Dezimaltrennzeichen, unabhängig von der Browsersprache.
 * Tausendertrennzeichen sind erlaubt, solange sie eindeutig sind („1.234,56“, „1,234.56“, „1.234.567“).
 * Ungültiges und Mehrdeutiges („1.234“) ergibt NaN statt eines geratenen Betrags.
 */
export function parseAmount(input: string, decimals = 2): number {
  const text = input.trim()
  const plain = new RegExp(`^(\\d+)(?:[.,](\\d{0,${decimals}}))?$|^[.,](\\d{1,${decimals || 1}})$`).exec(text)
  if (plain && (decimals > 0 || /^\d+$/.test(text))) {
    return Number(`${plain[1] ?? 0}.${plain[2] || plain[3] || 0}`)
  }

  // Gruppen aus je drei Ziffern, danach optional das jeweils andere Zeichen als Dezimaltrennzeichen
  const grouped = /^(\d{1,3}(?:([.,])\d{3})(?:\2\d{3})*)(?:(?!\2)[.,](\d*))?$/.exec(text)
  if (!grouped) return NaN
  const [, whole, separator, fraction] = grouped
  const ambiguous = fraction === undefined && whole.split(separator).length === 2
  if (ambiguous || (fraction?.length ?? 0) > decimals) return NaN
  return Number(`${whole.replaceAll(separator, '')}.${fraction || 0}`)
}

/** Zahl für das Eingabefeld, mit dem eingestellten Dezimaltrennzeichen und ohne Tausendertrennzeichen. */
export function formatAmount(value: number): string {
  return Number.isFinite(value) ? String(value).replace('.', region().decimalSeparator) : ''
}
