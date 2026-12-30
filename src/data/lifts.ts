import type { Day } from './dates'
import { programOf } from './labels'
import type { Entry, Exercise, Lift, LiftEntry, Measure, Program, SetRow, Split } from './types'

export function isLift(entry: Entry): entry is LiftEntry {
  // Checked at runtime too: stored data may predate the current shape.
  return entry.kind === 'lift' && entry.lift !== undefined && Array.isArray(entry.lift.sets)
}

export function doneSets(lift: Lift): SetRow[] {
  return lift.sets.filter((set) => set.done)
}

export function repsDone(sets: SetRow[]): number {
  return sets.reduce((sum, set) => sum + (set.done ? (set.reps ?? 0) : 0), 0)
}

/** A lift counts once at least one set is checked. */
export function isDone(entry: Entry): entry is LiftEntry {
  return isLift(entry) && entry.lift.sets.some((set) => set.done)
}

/** The exercises on a day's list, in order. */
export function listFor(exercises: Exercise[], split: Split, program: Program = 'regular'): Exercise[] {
  return exercises.filter((e) => e.split === split && programOf(e) === program && !e.archived)
}

export function liftOn(entries: Entry[], exerciseId: string, day: Day): LiftEntry | undefined {
  return entries.find(
    (e): e is LiftEntry => isLift(e) && e.day === day && e.lift.exerciseId === exerciseId,
  )
}

/** The last earlier day this exercise had checked sets. */
export function previousLift(entries: Entry[], exerciseId: string, before: Day): LiftEntry | undefined {
  let found: LiftEntry | undefined
  for (const e of entries) {
    if (!isLift(e) || e.lift.exerciseId !== exerciseId || e.day >= before || !isDone(e)) continue
    if (!found || e.day > found.day) found = e
  }
  return found
}

/** How many of this day's exercises have a checked set on the day. */
export function doneCount(entries: Entry[], split: Split, program: Program, day: Day): number {
  return entries.filter(
    (e) => isDone(e) && e.day === day && e.lift.split === split && programOf(e.lift) === program,
  ).length
}

/** The most recent day on or before `onOrBefore` with a checked set on this split. */
export function lastTrained(entries: Entry[], split: Split, program: Program, onOrBefore: Day): Day | null {
  let day: Day | null = null
  for (const e of entries) {
    if (
      isDone(e) &&
      e.lift.split === split &&
      programOf(e.lift) === program &&
      e.day <= onOrBefore &&
      (!day || e.day > day)
    ) {
      day = e.day
    }
  }
  return day
}

/** "135 × 8", "× 10" for bodyweight, "50 × 40 sec" or "30 sec" when timed. */
export function describeSet(set: SetRow, bodyweight: boolean, measure: Measure = 'reps'): string {
  const count = measure === 'seconds' ? `${set.reps ?? 0} sec` : `${set.reps ?? 0}`
  if (bodyweight || set.weight === null) return measure === 'seconds' ? count : `× ${count}`
  return `${set.weight} × ${count}`
}

export interface Session {
  day: Day
  /** Heaviest weight in a checked set; 0 for bodyweight. */
  topWeight: number
  /** Reps across checked sets. */
  totalReps: number
  sets: SetRow[]
  bodyweight: boolean
  measure: Measure
}

/** One point per day with checked sets among these lifts, oldest first. */
export function sessionsOf(lifts: LiftEntry[]): Session[] {
  return lifts
    .filter(isDone)
    .map((e) => {
      const sets = doneSets(e.lift)
      return {
        day: e.day,
        topWeight: e.lift.bodyweight ? 0 : Math.max(0, ...sets.map((s) => s.weight ?? 0)),
        totalReps: repsDone(sets),
        sets,
        bodyweight: e.lift.bodyweight,
        measure: e.lift.measure ?? 'reps',
      }
    })
    .sort((a, b) => (a.day < b.day ? -1 : 1))
}

/** One point per day this exercise had checked sets, oldest first. */
export function exerciseHistory(entries: Entry[], exerciseId: string): Session[] {
  return sessionsOf(
    entries.filter((e): e is LiftEntry => isLift(e) && e.lift.exerciseId === exerciseId),
  )
}

/** Exercises worth charting: on a list now, or removed but with history. */
export function chartableExercises(exercises: Exercise[], entries: Entry[]): Exercise[] {
  const withHistory = new Set(entries.filter(isDone).map((e) => e.lift.exerciseId))
  return exercises.filter((e) => withHistory.has(e.id))
}

/** The exercise with the most recent checked set, to chart by default. */
export function latestExercise(entries: Entry[]): string | null {
  let latest: LiftEntry | undefined
  for (const e of entries) {
    if (isDone(e) && (!latest || e.day > latest.day || (e.day === latest.day && e.at > latest.at))) {
      latest = e
    }
  }
  return latest?.lift.exerciseId ?? null
}
