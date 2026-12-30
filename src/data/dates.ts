// A "day" is a local calendar date as YYYY-MM-DD. Strings sort chronologically
// and stay put when the clock crosses a timezone or DST boundary.
export type Day = string

export function toDay(date: Date): Day {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// Noon, so adding or subtracting days never lands on the wrong date across DST.
export function fromDay(day: Day): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function addDays(day: Day, count: number): Day {
  const date = fromDay(day)
  date.setDate(date.getDate() + count)
  return toDay(date)
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: Day, to: Day): number {
  return Math.round((fromDay(to).getTime() - fromDay(from).getTime()) / 86_400_000)
}

/** Weeks run Monday to Sunday, so Monday = 0. */
export function weekdayOf(day: Day): number {
  return (fromDay(day).getDay() + 6) % 7
}

export function startOfWeek(day: Day): Day {
  return addDays(day, -weekdayOf(day))
}

export function weekOf(day: Day): Day[] {
  const start = startOfWeek(day)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

const weekdayLong = new Intl.DateTimeFormat(undefined, { weekday: 'long' })
const weekdayNarrow = new Intl.DateTimeFormat(undefined, { weekday: 'narrow' })
const weekdayShort = new Intl.DateTimeFormat(undefined, { weekday: 'short' })
const monthDayLong = new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' })
const monthDayShort = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const monthDayYear = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})
const fullDate = new Intl.DateTimeFormat(undefined, {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
})
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

export const format = {
  weekday: (day: Day) => weekdayLong.format(fromDay(day)),
  weekdayLetter: (day: Day) => weekdayNarrow.format(fromDay(day)),
  weekdayShort: (day: Day) => weekdayShort.format(fromDay(day)),
  monthDay: (day: Day) => monthDayLong.format(fromDay(day)),
  shortDate: (day: Day) => monthDayShort.format(fromDay(day)),
  shortDateYear: (day: Day) => monthDayYear.format(fromDay(day)),
  fullDate: (day: Day) => fullDate.format(fromDay(day)),
  dayOfMonth: (day: Day) => String(fromDay(day).getDate()),
  time: (timestamp: number) => clock.format(new Date(timestamp)),
}
