/**
 * Validierte kategoriale Palette (8 Slots, feste Reihenfolge, CVD-geprüft). Mehr als 8 Serien
 * bekommen kein neues Farbton-Recycling, sondern neutrales Grau.
 */
export const CATEGORY_PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
export const OVERFLOW_COLOR = '#8c959f'

export function seriesColor(index: number): string {
  return CATEGORY_PALETTE[index] ?? OVERFLOW_COLOR
}
