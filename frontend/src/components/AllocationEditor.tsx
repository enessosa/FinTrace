import { PlusIcon, TrashIcon } from '@primer/octicons-react'
import { Button, IconButton, Label, Select, Stack } from '@primer/react'
import type { Allocation, Etf } from '../api/investment'
import { evenWeights, totalWeight } from '../lib/plan'
import MoneyInput from './MoneyInput'

interface AllocationEditorProps {
  etfs: Etf[]
  allocations: Allocation[]
  onChange: (allocations: Allocation[]) => void
}

function AllocationEditor({ etfs, allocations, onChange }: AllocationEditorProps) {
  const sum = totalWeight(allocations)
  const used = new Set(allocations.map((a) => a.isin))
  const firstUnused = etfs.find((e) => !used.has(e.isin))

  const update = (index: number, patch: Partial<Allocation>) =>
    onChange(allocations.map((a, i) => (i === index ? { ...a, ...patch } : a)))

  return (
    <div>
      {allocations.map((allocation, index) => (
        <div className="box__row" key={`${allocation.isin}-${index}`}>
          <div className="grow">
            <Select
              block
              aria-label={`ETF ${index + 1}`}
              value={allocation.isin}
              onChange={(e) => update(index, { isin: e.target.value })}
            >
              {/* z. B. nach dem Löschen eines ETFs aus dem Katalog */}
              {!etfs.some((e) => e.isin === allocation.isin) && <Select.Option value={allocation.isin}>{`${allocation.isin} (nicht im Katalog)`}</Select.Option>}
              {etfs
                .filter((e) => e.isin === allocation.isin || !used.has(e.isin))
                .map((e) => (
                  <Select.Option key={e.isin} value={e.isin}>
                    {e.name}
                  </Select.Option>
                ))}
            </Select>
          </div>
          <MoneyInput
            value={allocation.weight}
            onChange={(weight) => update(index, { weight })}
            suffix="%"
            step={5}
            max={100}
            width={110}
            ariaLabel={`Gewicht ETF ${index + 1}`}
          />
          <IconButton
            icon={TrashIcon}
            variant="invisible"
            aria-label="ETF entfernen"
            disabled={allocations.length === 1}
            onClick={() => onChange(allocations.filter((_, i) => i !== index))}
          />
        </div>
      ))}
      <div className="box__row" style={{ background: 'var(--bgColor-muted)' }}>
        <Stack direction="horizontal" gap="condensed" className="grow" wrap="wrap">
          <Button
            size="small"
            leadingVisual={PlusIcon}
            disabled={!firstUnused}
            onClick={() => firstUnused && onChange([...allocations, { isin: firstUnused.isin, weight: 0 }])}
          >
            ETF hinzufügen
          </Button>
          <Button size="small" onClick={() => onChange(evenWeights(allocations.map((a) => a.isin)))}>
            Gleich verteilen
          </Button>
        </Stack>
        <Label variant={Math.abs(sum - 100) < 0.01 ? 'success' : 'danger'}>Summe {Number.isNaN(sum) ? '–' : sum} %</Label>
      </div>
    </div>
  )
}

export default AllocationEditor
