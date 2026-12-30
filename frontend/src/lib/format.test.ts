import { describe, expect, it } from 'vitest'
import { formatMoney, formatPercent, formatYears } from './format'

// Intl nutzt geschützte Leerzeichen, deshalb vor dem Vergleich normalisieren.
const plain = (s: string) => s.replace(/\s/g, ' ')

describe('format', () => {
  it('formats euro amounts in German style', () => {
    expect(plain(formatMoney(1234.5))).toBe('1.234,50 €')
    expect(plain(formatMoney(1234.5, { cents: false }))).toBe('1.235 €')
  })

  it('formats percent and years', () => {
    expect(plain(formatPercent(12.34))).toBe('12,3 %')
    expect(formatYears(1)).toBe('1 Jahr')
    expect(formatYears(10)).toBe('10 Jahre')
  })
})
