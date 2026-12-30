import { PlusIcon, TrashIcon } from '@primer/octicons-react'
import { Button, CounterLabel, IconButton, Label } from '@primer/react'
import type { Phase } from '../api/investment'
import { formatMoney, formatYears } from '../lib/format'
import { MAX_YEARS, phaseTimeline, totalYears } from '../lib/plan'
import MoneyInput from './MoneyInput'

const MAX_SLIDER_AMOUNT = 5000
const MAX_SLIDER_YEARS = 40

interface PhaseEditorProps {
  phases: Phase[]
  onChange: (phases: Phase[]) => void
}

/** Phasen mit Reglern: monatliche Rate und Dauer – z. B. 10 Jahre 500 €, danach 10 Jahre 1.000 €. */
function PhaseEditor({ phases, onChange }: PhaseEditorProps) {
  const timeline = phaseTimeline(phases)
  const years = totalYears(phases)
  // Solange eine Dauer ungültig ist, steht der Zeitraum dieser und der folgenden Phasen nicht fest.
  const range = (start: number, end: number) => (Number.isNaN(end) ? 'Jahr –' : `Jahr ${start + 1}–${end}`)

  const update = (index: number, patch: Partial<Phase>) =>
    onChange(phases.map((p, i) => (i === index ? { ...p, ...patch } : p)))

  return (
    <div>
      <div className="box__body" style={{ paddingBottom: 0 }}>
        <div className="timeline" aria-label="Zeitstrahl der Phasen">
          {timeline.map((seg) => (
            <div
              key={seg.index}
              className={`timeline__seg${seg.monthlyAmount === 0 ? ' timeline__seg--zero' : ''}`}
              style={{ flexGrow: seg.years || 1, flexBasis: 0 }}
              title={`Phase ${seg.index + 1}: ${range(seg.startYear, seg.endYear)}, ${formatMoney(seg.monthlyAmount, { cents: false })}/Monat`}
            >
              {formatMoney(seg.monthlyAmount, { cents: false })} · {seg.years || '–'} J.
            </div>
          ))}
        </div>
      </div>

      {timeline.map((seg) => (
        <div className="phase" key={seg.index}>
          <div>
            <CounterLabel>{seg.index + 1}</CounterLabel>
            <div className="small muted" style={{ marginTop: 4 }}>
              {range(seg.startYear, seg.endYear)}
            </div>
          </div>
          <div className="phase__slider">
            <label htmlFor={`phase-amount-${seg.index}`}>
              Rate / Monat <strong>{formatMoney(seg.monthlyAmount, { cents: false })}</strong>
            </label>
            <input
              id={`phase-amount-${seg.index}`}
              type="range"
              min={0}
              max={Math.max(MAX_SLIDER_AMOUNT, seg.monthlyAmount || 0)}
              step={25}
              value={seg.monthlyAmount || 0}
              onChange={(e) => update(seg.index, { monthlyAmount: Number(e.target.value) })}
            />
            <MoneyInput
              value={seg.monthlyAmount}
              onChange={(monthlyAmount) => update(seg.index, { monthlyAmount })}
              step={25}
              ariaLabel={`Rate Phase ${seg.index + 1}`}
            />
          </div>
          <div className="phase__slider">
            <label htmlFor={`phase-years-${seg.index}`}>
              Dauer <strong>{formatYears(seg.years)}</strong>
            </label>
            <input
              id={`phase-years-${seg.index}`}
              type="range"
              min={1}
              max={Math.max(MAX_SLIDER_YEARS, seg.years || 0)}
              step={1}
              value={seg.years || 1}
              onChange={(e) => update(seg.index, { years: Number(e.target.value) })}
            />
            <MoneyInput
              value={seg.years}
              onChange={(years) => update(seg.index, { years })}
              decimals={0}
              suffix="Jahre"
              min={1}
              max={MAX_YEARS}
              ariaLabel={`Dauer Phase ${seg.index + 1}`}
            />
          </div>
          <IconButton
            icon={TrashIcon}
            variant="invisible"
            aria-label={`Phase ${seg.index + 1} entfernen`}
            disabled={phases.length === 1}
            onClick={() => onChange(phases.filter((_, i) => i !== seg.index))}
          />
        </div>
      ))}

      <div className="box__row" style={{ background: 'var(--bgColor-muted)' }}>
        <span className="grow">
          <Button
            size="small"
            leadingVisual={PlusIcon}
            disabled={!(years < MAX_YEARS)}
            onClick={() =>
              onChange([
                ...phases,
                { monthlyAmount: phases.at(-1)?.monthlyAmount ?? 500, years: Math.min(5, MAX_YEARS - years) },
              ])
            }
          >
            Phase hinzufügen
          </Button>
        </span>
        <Label variant={years > MAX_YEARS ? 'danger' : 'secondary'}>
          Gesamt {formatYears(years)}
        </Label>
      </div>
    </div>
  )
}

export default PhaseEditor
