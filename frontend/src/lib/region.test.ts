import { afterEach, describe, expect, it } from 'vitest'
import { formatMoney, formatMoneyCompact } from './format'
import { addDays, formatDay, planningMonth, today } from './month'
import { formatAmount } from './parseAmount'
import { region, setRegion } from './region'

const plain = (s: string) => s.replace(/\s/g, ' ')

describe('region', () => {
  afterEach(() => setRegion({ locale: 'de-DE', currency: 'EUR' }))

  it('changes amounts and dates everywhere', () => {
    expect(plain(formatMoneyCompact(1_200_000))).toBe('1,2 Mio. €')
    setRegion({ locale: 'en-US', currency: 'USD' })
    expect(formatMoney(1234.5)).toBe('$1,234.50')
    expect(formatDay('2027-03-05')).toBe('03/05/2027')
    expect(formatAmount(1.5)).toBe('1.5')
    expect(region().currencySymbol).toBe('$')
  })

  it('knows the date in the time zone, whatever the device says', () => {
    const now = new Date('2026-12-31T23:30:00Z')
    setRegion({ locale: 'de-DE', currency: 'EUR', timeZone: 'Europe/Berlin' })
    expect(today(now)).toBe('2027-01-01')
    setRegion({ locale: 'de-DE', currency: 'EUR', timeZone: 'America/New_York' })
    expect(today(now)).toBe('2026-12-31')
    expect(planningMonth(20, now)).toBe('2027-01')
  })

  it('adds days across months', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
  })
})
