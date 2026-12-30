import { Stack } from '@primer/react'
import { CATEGORY_PALETTE } from '../lib/palette'

function ColorPicker({ color, onChange }: { color: string; onChange: (color: string) => void }) {
  return (
    <Stack direction="horizontal" gap="condensed" wrap="wrap" align="center">
      {CATEGORY_PALETTE.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Farbe ${c}`}
          aria-pressed={color === c}
          onClick={() => onChange(c)}
          style={{
            width: 24,
            height: 24,
            borderRadius: 6,
            background: c,
            cursor: 'pointer',
            border: color === c ? '2px solid var(--fgColor-default)' : '2px solid transparent',
            outline: '1px solid var(--borderColor-default)',
          }}
        />
      ))}
      <input type="color" aria-label="Eigene Farbe" value={color} onChange={(e) => onChange(e.target.value)} />
    </Stack>
  )
}

export default ColorPicker
