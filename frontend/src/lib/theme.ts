/** Hell/Dunkel gilt nur für dieses Gerät und liegt deshalb im Browser, nicht im Backend. */
export type Theme = 'auto' | 'light' | 'dark'

const KEY = 'fintrace-theme'

export function loadTheme(): Theme {
  const saved = localStorage.getItem(KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'auto'
}

export function saveTheme(theme: Theme) {
  localStorage.setItem(KEY, theme)
  applyTheme(theme)
}

/** <html> liegt außerhalb des ThemeProvider und braucht die Farben für Hintergrund und mobile Statusleiste. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.colorMode = theme
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const dark = theme === 'auto' ? meta.media.includes('dark') : theme === 'dark'
    meta.content = dark ? '#010409' : '#f6f8fa'
  }
}
