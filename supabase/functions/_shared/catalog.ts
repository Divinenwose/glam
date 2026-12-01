// Booking rules shared by the payment functions. Prices come from the database
// (`services` table); the browser only ever sends a service id.
export const DEFAULT_PLATFORM_FEE = 1500 // Naira, used if platform_settings has no valid value

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
export const TIME_RE = /^([01]\d|2[0-3]):(00|30)$/

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

/** Day name ("monday"...) of a YYYY-MM-DD date. */
export function dayName(date: string): string {
  return DAY_NAMES[new Date(`${date}T00:00:00Z`).getUTCDay()]
}

/** Minutes since midnight for "HH:MM" or "HH:MM:SS". */
export function toMinutes(time: string): number {
  const [h, m] = time.split(':')
  return Number(h) * 60 + Number(m)
}

/** Nigeria has no daylight saving: Lagos is always UTC+1. */
export function lagosTimestamp(date: string, time: string): number {
  return Date.parse(`${date}T${time}:00+01:00`)
}

export interface WorkingHours { start: string; end: string }

/** Is `time` inside the stylist's opening hours for that date? */
export function withinWorkingHours(
  hours: Record<string, WorkingHours | null> | null | undefined,
  date: string,
  time: string,
): boolean {
  const day = hours?.[dayName(date)]
  if (!day?.start || !day?.end) return false
  const t = toMinutes(time)
  return t >= toMinutes(day.start) && t < toMinutes(day.end)
}

/** Do [startA, startA+durA) and [startB, startB+durB) overlap? (minutes) */
export function overlaps(startA: number, durA: number, startB: number, durB: number): boolean {
  return startA < startB + durB && startA + durA > startB
}
