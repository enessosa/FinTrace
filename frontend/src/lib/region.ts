interface Region {
  locale: string
  currency: string
  /** ohne Angabe die des Geräts */
  timeZone?: string
}

function build({ locale, currency, timeZone }: Region) {
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency })
  const part = (type: Intl.NumberFormatPartTypes) => money.formatToParts(1.5).find((p) => p.type === type)?.value ?? ''
  return {
    money,
    moneyShort: new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }),
    moneyCompact: new Intl.NumberFormat(locale, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 }),
    percent: new Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 0 }),
    monthLong: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
    monthShort: new Intl.DateTimeFormat(locale, { month: 'short', year: '2-digit' }),
    day: new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric' }),
    /** immer gleich aufgebaut, nur um das heutige Datum in der Zeitzone zu bestimmen */
    isoParts: new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }),
    currencySymbol: part('currency'),
    decimalSeparator: part('decimal') || ',',
  }
}

let current = build({ locale: 'de-DE', currency: 'EUR' })

/** Einzige Stelle für Sprachformat, Währung und Zeitzone. Der SettingsProvider setzt sie vor dem Rendern. */
export function setRegion(region: Region) {
  current = build(region)
}

export const region = () => current
