/** Display helpers for the API's date and time strings.
 *
 * Everything here works on the raw strings rather than constructing `Date`
 * objects from them. A shift is wall-clock time at the restaurant, and parsing
 * "17:00:00" into a Date would drag the browser's timezone into a value that
 * has none. */

/** "17:00:00" -> "5:00 PM" */
export function formatTime(time: string): string {
  const [hoursText, minutes] = time.split(':')
  const hours = Number(hoursText)
  const period = hours < 12 ? 'AM' : 'PM'
  const displayHours = hours % 12 === 0 ? 12 : hours % 12

  return `${displayHours}:${minutes} ${period}`
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTime(start)} – ${formatTime(end)}`
}

/** "2026-08-11" -> "Tuesday, August 11" */
export function formatDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)

  // Constructed as UTC and formatted as UTC so the date cannot shift by a day
  // in timezones behind the meridian.
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

/** Today as `YYYY-MM-DD` in the user's own timezone, for date input defaults. */
export function todayAsInputValue(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${now.getFullYear()}-${month}-${day}`
}

/** Groups shifts by date, preserving the API's chronological ordering. */
export function groupByDate<T extends { date: string }>(items: T[]): [string, T[]][] {
  const groups = new Map<string, T[]>()

  for (const item of items) {
    const group = groups.get(item.date)
    if (group) group.push(item)
    else groups.set(item.date, [item])
  }

  return [...groups]
}
