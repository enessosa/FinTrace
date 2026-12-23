import { ThemeProvider } from '@primer/react'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import MoneyInput from './MoneyInput'

function setup(initial = 0, props: { step?: number; min?: number; max?: number } = {}) {
  const onChange = vi.fn()
  function Host() {
    const [value, setValue] = useState(initial)
    return (
      <ThemeProvider>
        <MoneyInput
          ariaLabel="Betrag"
          value={value}
          onChange={(v) => {
            onChange(v)
            setValue(v)
          }}
          {...props}
        />
        <button onClick={() => setValue(750)}>extern</button>
      </ThemeProvider>
    )
  }
  render(<Host />)
  return { onChange, input: screen.getByRole('textbox', { name: 'Betrag' }) }
}

describe('MoneyInput', () => {
  it.each(['12,99', '12.99'])('understands %s typed key by key', async (text) => {
    const { onChange, input } = setup()
    await userEvent.clear(input)
    await userEvent.type(input, text)
    expect(input).toHaveValue(text)
    expect(onChange).toHaveBeenLastCalledWith(12.99)
    await userEvent.tab()
    expect(input).toHaveValue('12,99')
  })

  it('reports invalid input as NaN and keeps the text visible', async () => {
    const { onChange, input } = setup(5)
    await userEvent.clear(input)
    await userEvent.type(input, '12,999')
    await userEvent.tab()
    expect(onChange).toHaveBeenLastCalledWith(NaN)
    expect(input).toHaveValue('12,999')
    expect(input).toBeInvalid()
  })

  it('rejects values outside of min and max', () => {
    const { onChange, input } = setup(5, { min: 1, max: 20 })
    for (const text of ['21', '0', '']) {
      fireEvent.change(input, { target: { value: text } })
      expect(onChange).toHaveBeenLastCalledWith(NaN)
    }
  })

  it('treats an empty field as 0', async () => {
    const { onChange, input } = setup(5)
    await userEvent.clear(input)
    expect(onChange).toHaveBeenLastCalledWith(0)
    await userEvent.tab()
    expect(input).toHaveValue('0')
  })

  it('shows values that are changed from outside', async () => {
    const { input } = setup()
    await userEvent.type(input, 'x')
    await userEvent.click(screen.getByRole('button', { name: 'extern' }))
    expect(input).toHaveValue('750')
  })

  it('steps with the arrow keys within the limits', () => {
    const { onChange, input } = setup(95, { step: 5, max: 100 })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(onChange).toHaveBeenLastCalledWith(100)
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(onChange).toHaveBeenLastCalledWith(95)
  })
})
