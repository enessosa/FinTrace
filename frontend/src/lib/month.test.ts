import { describe, expect, it } from 'vitest'
import { addMonths, currentMonth, formatDay, formatMonth, formatMonthShort, monthsInclusive, planningMonth } from './month'

describe('month', () => {
  it('adds months across year boundaries', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(addMonths('2026-05', 24)).toBe('2028-05')
  })

  it('plans the next month once the salary is due', () => {
    expect(planningMonth(20, new Date(2026, 11, 19))).toBe('2026-12')
    expect(planningMonth(20, new Date(2026, 11, 29))).toBe('2027-01')
  })

  it('counts both ends', () => {
    expect(monthsInclusive('2026-12', '2026-12')).toBe(1)
    expect(monthsInclusive('2026-11', '2027-02')).toBe(4)
  })

  it('uses local time and German formats', () => {
    expect(currentMonth(new Date(2027, 0, 1, 0, 5))).toBe('2027-01')
    expect(formatMonth('2027-03')).toBe('März 2027')
    expect(formatMonthShort('2026-12')).toBe('Dez. 26')
    expect(formatDay('2027-03-05')).toBe('05.03.2027')
  })
})
