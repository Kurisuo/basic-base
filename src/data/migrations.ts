import type { Day } from './dates'
import { FUNCTIONAL_EXERCISES } from './functional'
import { cleanName, exerciseKey, newId } from './ids'
import { isLift, repsDone } from './lifts'
import type { BasicEntry, Entry, Exercise, LiftEntry, SavedState, SetRow, Split } from './types'

// Lives in its own module so the store can't be created before these are
// defined: hydration, and so migration, runs as the store is created.

export const STORAGE_KEY = 'basic-base'
// 5 adds skincare, life goals and to-dos. Their defaults are filled in on load,
// so nothing converts; the bump is so an older build refuses this data rather
// than saving it back without them.
export const VERSION = 6

/** Version 1 logged push-ups, pull-ups and squats as kinds of their own, one entry per set. */
type LegacyKind = 'pushups' | 'pullups' | 'squats'

interface LegacyEntry {
  id: string
  kind: LegacyKind
  amount: number
  day: Day
  at: number
}

type EntryV1 = BasicEntry | LegacyEntry

/** Version 2 stored each lift as one weight with a sets count. */
interface LiftV2 {
  split: Split
  name: string
  weight: number
  sets: number
  reps: number
}

type EntryV2 = BasicEntry | (Omit<LiftEntry, 'lift'> & { lift: LiftV2 })

const LEGACY: Record<LegacyKind, { split: Split; name: string }> = {
  pushups: { split: 'push', name: 'Push-ups' },
  pullups: { split: 'pull', name: 'Pull-ups' },
  squats: { split: 'legs', name: 'Squats' },
}

function isLegacy(entry: EntryV1): entry is LegacyEntry {
  return Object.hasOwn(LEGACY, entry.kind)
}

// Each day's sets of one movement become a single bodyweight lift, using the
// average reps.
function convertLegacySets(entries: EntryV1[]): EntryV2[] {
  const kept: EntryV2[] = []
  const groups = new Map<string, LegacyEntry[]>()
  for (const entry of entries) {
    if (!isLegacy(entry)) {
      kept.push(entry)
      continue
    }
    const key = `${entry.day}|${entry.kind}`
    groups.set(key, [...(groups.get(key) ?? []), entry])
  }
  for (const sets of groups.values()) {
    const { split, name } = LEGACY[sets[0].kind]
    const reps = Math.max(1, Math.round(sets.reduce((sum, e) => sum + e.amount, 0) / sets.length))
    kept.push({
      id: newId(),
      kind: 'lift',
      amount: sets.length * reps,
      day: sets[0].day,
      at: Math.min(...sets.map((e) => e.at)),
      lift: { split, name, weight: 0, sets: sets.length, reps },
    })
  }
  return kept
}

// Each version 2 lift becomes set rows on an exercise, and every exercise
// logged becomes part of its day's list, in order of first use. One never
// lifted with weight is taken to be bodyweight. A lift entry missing its lift
// is kept as it was; isLift skips it everywhere.
function convertToSetRows(entries: EntryV2[]): { entries: (Entry | EntryV2)[]; exercises: Exercise[] } {
  const exercises = new Map<string, Exercise>()
  const weighted = new Set<string>()
  const sorted = [...entries].sort((a, b) => a.at - b.at)
  for (const entry of sorted) {
    if (entry.kind !== 'lift' || !entry.lift) continue
    const old = entry.lift
    const key = `${old.split}|${exerciseKey(old.name)}`
    if (!exercises.has(key)) {
      exercises.set(key, {
        id: newId(),
        split: old.split,
        name: cleanName(old.name),
        bodyweight: true,
        archived: false,
      })
    }
    if (old.weight > 0) weighted.add(key)
  }
  for (const key of weighted) exercises.get(key)!.bodyweight = false

  const converted = entries.map((entry): Entry | EntryV2 => {
    if (entry.kind !== 'lift' || !entry.lift) return entry
    const old = entry.lift
    const exercise = exercises.get(`${old.split}|${exerciseKey(old.name)}`)!
    const sets: SetRow[] = Array.from({ length: old.sets }, () => ({
      weight: exercise.bodyweight ? null : old.weight,
      reps: old.reps,
      done: true,
    }))
    return {
      ...entry,
      amount: repsDone(sets),
      lift: { exerciseId: exercise.id, split: old.split, name: old.name, bodyweight: exercise.bodyweight, sets },
    }
  })
  return { entries: converted, exercises: [...exercises.values()] }
}

// Version 3 converted lifts one to one, so an exercise logged twice on one day
// under version 2 ended up as two entries. The app expects one per exercise per
// day, and saving would drop the second, so they become one: sets in the order
// they were logged, under the earliest entry's id and time.
function mergeSameDayLifts(entries: Entry[]): Entry[] {
  const groups = new Map<string, LiftEntry[]>()
  for (const entry of entries) {
    if (!isLift(entry)) continue
    const key = `${entry.day}|${entry.lift.exerciseId}`
    groups.set(key, [...(groups.get(key) ?? []), entry])
  }

  const replaced = new Map<Entry, Entry | null>()
  for (const group of groups.values()) {
    if (group.length < 2) continue
    const ordered = [...group].sort((a, b) => a.at - b.at)
    const [first] = ordered
    const sets = ordered.flatMap((e) => e.lift.sets)
    const merged: LiftEntry = { ...first, amount: repsDone(sets), lift: { ...first.lift, sets } }
    for (const entry of group) replaced.set(entry, entry === first ? merged : null)
  }
  if (replaced.size === 0) return entries

  const result: Entry[] = []
  for (const entry of entries) {
    const next = replaced.has(entry) ? replaced.get(entry) : entry
    if (next) result.push(next)
  }
  return result
}

// A copy of the stored data exactly as it was, before anything converts it.
// The first copy for a version is kept.
function backUp(version: number) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const key = `${STORAGE_KEY}:backup:v${version}`
    if (raw !== null && localStorage.getItem(key) === null) localStorage.setItem(key, raw)
  } catch {
    // Storage unavailable or full: migrate anyway rather than refuse to load.
  }
}

/** What older stored data looks like at its own version, before converting. */
interface StoredState {
  entries?: unknown[]
  exercises?: Exercise[]
  goals?: SavedState['goals']
}

/** Brings stored data from `version` up to the current shape. */
export function migrate(persisted: unknown, version: number): Partial<SavedState> {
  // Data from a newer build can't be understood here; relabelling it as this
  // version would quietly lose whatever the newer build added.
  if (version > VERSION) {
    throw new Error(`Saved data is version ${version}, newer than this app's version ${VERSION}`)
  }
  backUp(version)

  const saved = { ...(persisted as StoredState | null) }
  // 6 adds the functional week. Its lists are added once; their ids are fixed,
  // so nothing already there is added twice.
  if (version < 6) {
    const have = new Set((saved.exercises ?? []).map((e) => e.id))
    saved.exercises = [...(saved.exercises ?? []), ...FUNCTIONAL_EXERCISES.filter((e) => !have.has(e.id))]
  }
  let entries = saved.entries
  if (!Array.isArray(entries)) return saved as Partial<SavedState>
  if (version < 2) entries = convertLegacySets(entries as EntryV1[])
  if (version < 3) {
    const converted = convertToSetRows(entries as EntryV2[])
    entries = converted.entries
    saved.exercises = converted.exercises
  }
  if (version < 4) entries = mergeSameDayLifts(entries as Entry[])
  return { ...saved, entries: entries as Entry[] }
}
