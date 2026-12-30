import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isLift } from './lifts'
import { migrate, STORAGE_KEY, VERSION } from './migrations'
import { FUNCTIONAL_EXERCISES } from './functional'
import type { Entry, LiftEntry } from './types'

function fakeStorage() {
  const items = new Map<string, string>()
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}

let storage: ReturnType<typeof fakeStorage>

beforeEach(() => {
  storage = fakeStorage()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function lifts(entries: Entry[] | undefined): LiftEntry[] {
  return (entries ?? []).filter(isLift)
}

const goals = { water: 80, waterStep: 8, meals: 3, workouts: 4, shampooDays: [0, 3] }

describe('migrate', () => {
  it('turns version 1 per-set push-ups and squats into bodyweight lifts', () => {
    const saved = {
      entries: [
        { id: 'w', kind: 'water', amount: 8, day: '2025-03-01', at: 1 },
        { id: 'p1', kind: 'pushups', amount: 10, day: '2025-03-01', at: 30 },
        { id: 'p2', kind: 'pushups', amount: 12, day: '2025-03-01', at: 20 },
        { id: 'p3', kind: 'pushups', amount: 8, day: '2025-03-01', at: 40 },
        { id: 's1', kind: 'squats', amount: 20, day: '2025-03-02', at: 50 },
        { id: 's2', kind: 'squats', amount: 21, day: '2025-03-02', at: 60 },
      ],
      goals,
    }
    const result = migrate(saved, 1)

    expect(result.goals).toEqual(goals)
    expect(result.entries?.find((e) => e.id === 'w')).toEqual(saved.entries[0])
    expect(result.exercises).toHaveLength(2)
    const pushups = result.exercises!.find((e) => e.name === 'Push-ups')!
    const squats = result.exercises!.find((e) => e.name === 'Squats')!
    expect(pushups).toMatchObject({ split: 'push', bodyweight: true, archived: false })
    expect(squats).toMatchObject({ split: 'legs', bodyweight: true, archived: false })

    const converted = lifts(result.entries)
    expect(converted).toHaveLength(2)
    const push = converted.find((e) => e.lift.exerciseId === pushups.id)!
    expect(push).toMatchObject({ kind: 'lift', day: '2025-03-01', at: 20, amount: 30 })
    expect(push.lift).toEqual({
      exerciseId: pushups.id,
      split: 'push',
      name: 'Push-ups',
      bodyweight: true,
      sets: Array(3).fill({ weight: null, reps: 10, done: true }),
    })
    const squat = converted.find((e) => e.lift.exerciseId === squats.id)!
    // 20.5 average reps rounds to 21.
    expect(squat).toMatchObject({ day: '2025-03-02', at: 50, amount: 42 })
    expect(squat.lift.sets).toEqual(Array(2).fill({ weight: null, reps: 21, done: true }))
  })

  it('turns version 2 lifts into exercises with set rows', () => {
    const saved = {
      entries: [
        {
          id: 'b1',
          kind: 'lift',
          amount: 24,
          day: '2025-06-01',
          at: 100,
          lift: { split: 'push', name: 'Bench press', weight: 135, sets: 3, reps: 8 },
        },
        {
          id: 'd1',
          kind: 'lift',
          amount: 30,
          day: '2025-06-01',
          at: 200,
          lift: { split: 'push', name: 'Dips', weight: 0, sets: 3, reps: 10 },
        },
        {
          id: 'b2',
          kind: 'lift',
          amount: 16,
          day: '2025-06-04',
          at: 300,
          // Same exercise: case and spacing don't matter.
          lift: { split: 'push', name: ' bench  Press ', weight: 140, sets: 2, reps: 8 },
        },
        { id: 'm', kind: 'meal', amount: 1, day: '2025-06-04', at: 400 },
      ],
      goals,
    }
    const result = migrate(saved, 2)

    expect(result.exercises?.map((e) => [e.name, e.bodyweight])).toEqual([
      ['Bench press', false],
      ['Dips', true],
    ])
    const [bench, dips] = result.exercises!
    expect(result.entries?.map((e) => e.id)).toEqual(['b1', 'd1', 'b2', 'm'])
    const [b1, d1, b2] = lifts(result.entries)
    expect(b1.lift).toEqual({
      exerciseId: bench.id,
      split: 'push',
      name: 'Bench press',
      bodyweight: false,
      sets: Array(3).fill({ weight: 135, reps: 8, done: true }),
    })
    expect(b1.amount).toBe(24)
    expect(d1.lift).toMatchObject({ exerciseId: dips.id, bodyweight: true })
    expect(d1.lift.sets).toEqual(Array(3).fill({ weight: null, reps: 10, done: true }))
    expect(b2.lift.exerciseId).toBe(bench.id)
    expect(b2.lift.sets).toEqual(Array(2).fill({ weight: 140, reps: 8, done: true }))
  })

  it('merges two same-day entries for one exercise, keeping every set', () => {
    const lift = (sets: LiftEntry['lift']['sets']) => ({
      exerciseId: 'bench',
      split: 'push' as const,
      name: 'Bench press',
      bodyweight: false,
      sets,
    })
    const later: LiftEntry = {
      id: 'later',
      kind: 'lift',
      amount: 6,
      day: '2025-09-01',
      at: 500,
      lift: lift([
        { weight: 145, reps: 6, done: true },
        { weight: 145, reps: 5, done: false },
      ]),
    }
    const earlier: LiftEntry = {
      id: 'earlier',
      kind: 'lift',
      amount: 20,
      day: '2025-09-01',
      at: 100,
      lift: lift([
        { weight: 135, reps: 10, done: true },
        { weight: 135, reps: 10, done: true },
      ]),
    }
    const otherDay: LiftEntry = { ...earlier, id: 'other-day', day: '2025-09-03' }
    const otherExercise: LiftEntry = {
      ...earlier,
      id: 'other-exercise',
      lift: { ...earlier.lift, exerciseId: 'row', split: 'pull', name: 'Row' },
    }
    const water: Entry = { id: 'w', kind: 'water', amount: 8, day: '2025-09-01', at: 50 }
    const saved = {
      entries: [later, water, otherExercise, earlier, otherDay],
      exercises: [],
      goals,
    }
    const result = migrate(saved, 3)

    // The merged entry takes the earlier one's place.
    expect(result.entries?.map((e) => e.id)).toEqual(['w', 'other-exercise', 'earlier', 'other-day'])
    const merged = result.entries![2] as LiftEntry
    expect(merged).toMatchObject({ id: 'earlier', at: 100, day: '2025-09-01', amount: 26 })
    expect(merged.lift.sets).toEqual([...earlier.lift.sets, ...later.lift.sets])
    // Untouched entries come through as they were.
    expect(result.entries![0]).toBe(water)
    expect(result.entries![1]).toBe(otherExercise)
    expect(result.entries![3]).toBe(otherDay)
  })

  it('merges version 2 lifts logged twice on one day after converting them', () => {
    const v2 = (id: string, at: number, weight: number, sets: number, reps: number) => ({
      id,
      kind: 'lift',
      amount: sets * reps,
      day: '2025-06-01',
      at,
      lift: { split: 'push', name: 'Bench press', weight, sets, reps },
    })
    const result = migrate({ entries: [v2('a', 100, 135, 3, 8), v2('b', 200, 155, 1, 3)], goals }, 2)

    const [entry, ...rest] = lifts(result.entries)
    expect(rest).toHaveLength(0)
    expect(entry).toMatchObject({ id: 'a', at: 100, amount: 27 })
    expect(entry.lift.sets).toEqual([
      ...Array(3).fill({ weight: 135, reps: 8, done: true }),
      { weight: 155, reps: 3, done: true },
    ])
  })

  it('backs up the stored data before converting, keeping the first copy', () => {
    storage.setItem(STORAGE_KEY, '{"state":{"entries":[]},"version":3}')
    migrate({ entries: [] }, 3)
    expect(storage.getItem(`${STORAGE_KEY}:backup:v3`)).toBe('{"state":{"entries":[]},"version":3}')

    storage.setItem(STORAGE_KEY, 'changed')
    migrate({ entries: [] }, 3)
    expect(storage.getItem(`${STORAGE_KEY}:backup:v3`)).toBe('{"state":{"entries":[]},"version":3}')
  })

  it('still migrates when the backup cannot be written', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => 'x',
      setItem: () => {
        throw new Error('QuotaExceededError')
      },
    })
    expect(migrate({ entries: [], goals }, 3)).toEqual({ entries: [], goals, exercises: FUNCTIONAL_EXERCISES })
  })

  it('adds the functional week once, keeping existing exercises', () => {
    const mine = { id: 'mine', split: 'push' as const, name: 'Bench press', bodyweight: false, archived: false }
    const once = migrate({ entries: [], exercises: [mine], goals }, 5)
    expect(once.exercises?.[0]).toEqual(mine)
    expect(once.exercises).toHaveLength(1 + FUNCTIONAL_EXERCISES.length)
    // Already there (say, from an earlier partial run): nothing doubles up.
    const again = migrate({ entries: [], exercises: once.exercises, goals }, 5)
    expect(again.exercises).toHaveLength(once.exercises!.length)
    // Current data is left alone.
    expect(migrate({ entries: [], exercises: [mine], goals }, VERSION).exercises).toEqual([mine])
  })

  it('refuses data from a newer version', () => {
    storage.setItem(STORAGE_KEY, 'newer')
    expect(() => migrate({ entries: [] }, VERSION + 1)).toThrow()
    expect(storage.items.size).toBe(1)
  })
})
