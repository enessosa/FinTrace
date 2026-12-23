import { describe, expect, it } from 'vitest'
import { formatAmount, parseAmount } from './parseAmount'

describe('parseAmount', () => {
  it.each([
    ['12,99', 12.99],
    ['12.99', 12.99],
    ['0.5', 0.5],
    ['0,05', 0.05],
    ['12,', 12],
    [',5', 0.5],
    ['1500', 1500],
    [' 7 ', 7],
    ['1.234,56', 1234.56],
    ['1,234.56', 1234.56],
    ['1.234.567', 1234567],
  ])('reads %s as %d', (text, expected) => {
    expect(parseAmount(text)).toBe(expected)
  })

  it.each(['', 'abc', '-5', '12,99 €', '1e3', ',', '12,999', '1.234', '1,234', '1.23,45', '12.34.56', '1.234,567'])(
    'rejects %s instead of guessing',
    (text) => {
      expect(parseAmount(text)).toBeNaN()
    },
  )

  it('rejects fractions when only whole numbers are allowed', () => {
    expect(parseAmount('10', 0)).toBe(10)
    for (const text of ['1,5', '1.5', ',5', '10,']) expect(parseAmount(text, 0)).toBeNaN()
  })

  it('formats with a comma so that the value can be read back', () => {
    expect(formatAmount(1234.5)).toBe('1234,5')
    expect(parseAmount(formatAmount(1234.5))).toBe(1234.5)
    expect(formatAmount(NaN)).toBe('')
  })
})
