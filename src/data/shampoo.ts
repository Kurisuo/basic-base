import { addDays, weekdayOf, weekOf } from './dates'
import type { Day } from './dates'
import { onDay, total } from './selectors'
import type { DayIndex } from './selectors'

// Twice a week, three days apart, so the gaps alternate 3 and 4 days.
export const SHAMPOO_PAIRS: readonly (readonly [number, number])[] = [
  [0, 3],
  [1, 4],
  [2, 5],
  [3, 6],
]

export function washedOn(index: DayIndex, day: Day): boolean {
  return total(onDay(index, day), 'shampoo') > 0
}

export type ShampooStatus =
  | { kind: 'washed'; next: Day }
  | { kind: 'due' }
  | { kind: 'rest'; next: Day }
  | { kind: 'makeup'; missed: Day }
  | { kind: 'missed' }
  | { kind: 'off'; next: Day | null }

function nextPlanned(after: Day, plan: number[]): Day {
  for (let i = 1; i <= 7; i++) {
    const day = addDays(after, i)
    if (plan.includes(weekdayOf(day))) return day
  }
  return addDays(after, 7)
}

// Where `day` stands against the plan. Past days only say whether a planned
// wash happened; today also applies the missed-day rule: make it up as soon as
// possible, but never wash two days running.
export function shampooStatus(index: DayIndex, day: Day, today: Day, plan: number[]): ShampooStatus {
  const planned = (d: Day) => plan.includes(weekdayOf(d))

  if (washedOn(index, day)) return { kind: 'washed', next: nextPlanned(day, plan) }
  if (day < today) return planned(day) ? { kind: 'missed' } : { kind: 'off', next: null }

  if (washedOn(index, addDays(day, -1))) return { kind: 'rest', next: nextPlanned(day, plan) }
  if (planned(day)) return { kind: 'due' }

  const week = weekOf(day)
  const lastPlanned = week.filter((d) => d < day && planned(d)).at(-1)
  if (lastPlanned && !week.some((d) => d >= lastPlanned && d < day && washedOn(index, d))) {
    return { kind: 'makeup', missed: lastPlanned }
  }
  return { kind: 'off', next: nextPlanned(day, plan) }
}
