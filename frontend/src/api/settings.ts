import { get, post, put } from './client'

export interface Settings {
  /** vor Abbuchungen ans Überweisen aufs Gehaltskonto erinnern */
  debitReminder: boolean
  debitDaysBefore: number
  /** am Monatsende ans Eintragen der Kontostände erinnern */
  balanceReminder: boolean
  /** Tage vor dem letzten Tag des Monats */
  balanceDaysBefore: number
  /** ab dieser Uhrzeit kommen Nachrichten */
  reminderHour: number
  /** ab diesem Tag wird der nächste Monat geplant */
  planningDay: number
  /** so viele Tage vorher steht Fälliges unter „Zu tun“ */
  dueSoonDays: number
  /** danach gilt ein Marktpreis als veraltet */
  staleMonths: number
  /** z. B. Europe/Berlin, bestimmt, was „heute“ ist */
  timeZone: string
  /** Zahlen- und Datumsformat, z. B. de-DE */
  locale: string
  /** ISO-Code, Beträge werden nicht umgerechnet */
  currency: string
}

/** Wie in der Datenbank (V9__settings.sql, V13__region.sql), gilt bis die Einstellungen geladen sind. */
export const DEFAULT_SETTINGS: Settings = {
  debitReminder: true,
  debitDaysBefore: 1,
  balanceReminder: true,
  balanceDaysBefore: 0,
  reminderHour: 9,
  planningDay: 20,
  dueSoonDays: 14,
  staleMonths: 6,
  timeZone: 'Europe/Berlin',
  locale: 'de-DE',
  currency: 'EUR',
}

export const fetchSettings = () => get<Settings>('/settings')
export const saveSettings = (settings: Settings) => put<void>('/settings', settings)

export const fetchNotificationStatus = () => get<{ enabled: boolean }>('/notifications')
export const sendTestNotification = () => post<void>('/notifications/test', {})
