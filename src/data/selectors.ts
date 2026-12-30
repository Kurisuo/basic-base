import type { Day } from './dates'
import { isDone, isLift } from './lifts'
import { useStore } from './store'
import type { Entry, Kind, LiftEntry } from './types'

export type DayIndex = Map<Day, Entry[]>
type LiftIndex = Map<string, LiftEntry[]>

const NONE: Entry[] = []
const NO_LIFTS: LiftEntry[] = []

// Every change to the store makes a new entries array, so an index built for
// one array stays right for as long as that array is current. Caching by array
// lets every component share one index instead of each rescanning on render.
const dayIndexes = new WeakMap<Entry[], DayIndex>()
const liftIndexes = new WeakMap<Entry[], LiftIndex>()

function indexByDay(entries: Entry[]): DayIndex {
  const cached = dayIndexes.get(entries)
  if (cached) return cached
  const index: DayIndex = new Map()
  for (const entry of entries) {
    const list = index.get(entry.day)
    if (list) list.push(entry)
    else index.set(entry.day, [entry])
  }
  dayIndexes.set(entries, index)
  return index
}

/** Each exercise's lift entries, oldest day first. */
function indexLifts(entries: Entry[]): LiftIndex {
  const cached = liftIndexes.get(entries)
  if (cached) return cached
  const index: LiftIndex = new Map()
  for (const entry of entries) {
    if (!isLift(entry)) continue
    const list = index.get(entry.lift.exerciseId)
    if (list) list.push(entry)
    else index.set(entry.lift.exerciseId, [entry])
  }
  // Stable, so entries on the same day keep the order they were stored in.
  for (const list of index.values()) list.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
  liftIndexes.set(entries, index)
  return index
}

export function useDayIndex(): DayIndex {
  return indexByDay(useStore((state) => state.entries))
}

/** An exercise's lift entries, oldest day first. */
export function useLiftHistory(exerciseId: string): LiftEntry[] {
  return indexLifts(useStore((state) => state.entries)).get(exerciseId) ?? NO_LIFTS
}

export function onDay(index: DayIndex, day: Day): Entry[] {
  return index.get(day) ?? NONE
}

export function ofKind(entries: Entry[], kind: Kind): Entry[] {
  return entries.filter((entry) => entry.kind === kind).sort((a, b) => a.at - b.at)
}

export function total(entries: Entry[], kind: Kind): number {
  let sum = 0
  for (const entry of entries) if (entry.kind === kind) sum += entry.amount
  return sum
}

// Any day with a checked set counts as a workout. Morning mobility is daily
// stretching, so it doesn't make a day a workout day.
export function isWorkoutDay(entries: Entry[]): boolean {
  return entries.some((e) => isDone(e) && e.lift.split !== 'mobility')
}
