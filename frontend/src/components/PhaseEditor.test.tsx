import { ThemeProvider } from '@primer/react'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import PhaseEditor from './PhaseEditor'

const phases = [
  { monthlyAmount: 500, years: 10 },
  { monthlyAmount: 1000, years: 10 },
]

function renderEditor(onChange = vi.fn()) {
  render(
    <ThemeProvider>
      <PhaseEditor phases={phases} onChange={onChange} />
    </ThemeProvider>,
  )
  return onChange
}

describe('PhaseEditor', () => {
  it('shows every phase with its year range', () => {
    renderEditor()
    expect(screen.getByText('Jahr 1–10')).toBeInTheDocument()
    expect(screen.getByText('Jahr 11–20')).toBeInTheDocument()
    expect(screen.getByText('Gesamt 20 Jahre')).toBeInTheDocument()
  })

  it('changes the monthly amount with the slider', () => {
    const onChange = renderEditor()
    fireEvent.change(screen.getAllByRole('slider')[0], { target: { value: '750' } })
    expect(onChange).toHaveBeenCalledWith([{ monthlyAmount: 750, years: 10 }, phases[1]])
  })

  it('adds a phase that continues with the last rate', () => {
    const onChange = renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Phase hinzufügen' }))
    expect(onChange).toHaveBeenCalledWith([...phases, { monthlyAmount: 1000, years: 5 }])
  })

  it('removes a phase', () => {
    const onChange = renderEditor()
    fireEvent.click(screen.getByRole('button', { name: 'Phase 1 entfernen' }))
    expect(onChange).toHaveBeenCalledWith([phases[1]])
  })
})
