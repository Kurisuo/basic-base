import { addDays, fromDay } from './dates'
import { FUNCTIONAL_EXERCISES } from './functional'
import type { Day } from './dates'
import { newId } from './ids'
import { repsDone } from './lifts'
import type { BasicEntry, Entry, Exercise, SetRow, Split } from './types'

// A push/pull/legs week, with weights that creep up over the eight weeks.
type Lifting = Exclude<Split, 'mobility'>
const SPLIT_ON: Partial<Record<number, Lifting>> = { 1: 'push', 3: 'pull', 5: 'legs', 6: 'push' }
const PROGRAM: Record<Lifting, { name: string; from: number; gain: number; sets: number; reps: number }[]> = {
  push: [
    { name: 'Bench press', from: 135, gain: 20, sets: 3, reps: 8 },
    { name: 'Overhead press', from: 85, gain: 10, sets: 3, reps: 8 },
    { name: 'Dips', from: 0, gain: 0, sets: 3, reps: 10 },
  ],
  pull: [
    { name: 'Pull-ups', from: 0, gain: 0, sets: 3, reps: 6 },
    { name: 'Barbell row', from: 115, gain: 20, sets: 3, reps: 10 },
  ],
  legs: [
    { name: 'Squat', from: 185, gain: 30, sets: 3, reps: 6 },
    { name: 'Romanian deadlift', from: 135, gain: 20, sets: 3, reps: 10 },
  ],
}

// Eight weeks of plausible history for previewing the Progress screen during
// development. Seeded so it looks the same on every load.
export function sampleData(today: Day): { entries: Entry[]; exercises: Exercise[] } {
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  const between = (low: number, high: number) => Math.round(low + random() * (high - low))

  const entries: Entry[] = []
  const exercises: Exercise[] = Object.entries(PROGRAM).flatMap(([split, items]) =>
    items.map((item) => ({
      id: newId(),
      split: split as Split,
      name: item.name,
      bodyweight: item.from === 0,
      archived: false,
    })),
  )
  const add = (kind: BasicEntry['kind'], amount: number, day: Day, hour: number) => {
    const at = fromDay(day).setHours(hour, between(0, 59))
    entries.push({ id: newId(), kind, amount, day, at })
  }

  const DAYS = 55
  const climb = new Map<string, { weight: number; reps: number }>()
  for (let back = DAYS; back >= 0; back--) {
    const day = addDays(today, -back)
    const isToday = back === 0
    const progress = (DAYS - back) / DAYS

    const taps = isToday ? 4 : between(5, 8) + Math.round(progress * 2)
    for (let i = 0; i < taps; i++) add('water', 8, day, 8 + i)

    const meals = isToday ? 2 : between(2, 3) + (random() < 0.15 ? 1 : 0)
    for (let i = 0; i < meals; i++) add('meal', 1, day, 8 + i * 5)

    const weekday = fromDay(day).getDay()
    if ((weekday === 1 || weekday === 4) && random() > 0.15) add('shampoo', 1, day, 21)

    const split = isToday ? 'push' : SPLIT_ON[weekday]
    if (split && (isToday || random() > 0.2)) {
      // Today shows a session in progress: just the first exercise.
      const program = isToday ? PROGRAM[split].slice(0, 1) : PROGRAM[split]
      program.forEach((item, i) => {
        const exercise = exercises.find((e) => e.name === item.name)!
        // Climb one rep a session; once every set reaches the top, go up and start again.
        const state = climb.get(item.name) ?? { weight: item.from, reps: item.from > 0 ? 8 : item.reps }
        const sets: SetRow[] = Array.from({ length: item.sets }, (_, n) => ({
          weight: item.from > 0 ? state.weight : null,
          reps: Math.max(1, state.reps - (n === item.sets - 1 && random() < 0.4 ? 1 : 0)),
          done: true,
        }))
        const allHit = sets.every((set) => (set.reps ?? 0) >= 12)
        const bump = random() < 0.75 ? 1 : 0
        climb.set(
          item.name,
          item.from === 0
            ? { weight: 0, reps: state.reps + (random() < 0.5 ? 1 : 0) }
            : allHit
              ? { weight: state.weight + (split === 'legs' ? 10 : 5), reps: 8 }
              : { weight: state.weight, reps: Math.min(12, state.reps + bump) },
        )
        entries.push({
          id: newId(),
          kind: 'lift',
          amount: repsDone(sets),
          day,
          at: fromDay(day).setHours(17, i * 10),
          lift: { exerciseId: exercise.id, split, name: item.name, bodyweight: exercise.bodyweight, sets },
        })
      })
    }
  }

  // The functional week's lists stay, so it can be previewed too.
  return { entries, exercises: [...exercises, ...FUNCTIONAL_EXERCISES] }
}
