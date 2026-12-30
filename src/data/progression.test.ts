import { describe, expect, it } from 'vitest'
import type { Session } from './lifts'
import { assess, hintsFor, planFor, replay, targetsOf } from './progression'
import type { Exercise, SetRow } from './types'

function exercise(overrides: Partial<Exercise> = {}): Exercise {
  return { id: 'e1', split: 'push', name: 'Bench press', bodyweight: false, archived: false, ...overrides }
}

function rows(weight: number | null, reps: number[], done = true): SetRow[] {
  return reps.map((r) => ({ weight, reps: r, done }))
}

let dayCount = 0
function session(weight: number | null, reps: number[]): Session {
  const sets = rows(weight, reps)
  dayCount++
  return {
    day: `2026-01-${String(dayCount).padStart(2, '0')}`,
    topWeight: weight ?? 0,
    totalReps: reps.reduce((a, b) => a + b, 0),
    sets,
    bodyweight: weight === null,
    measure: 'reps',
  }
}

function expectReplayMatches(ex: Exercise, history: Session[]) {
  const plans = replay(ex, history)
  expect(plans).toHaveLength(history.length + 1)
  expect(plans.at(-1)).toEqual(planFor(ex, history))
  // Each plan is what planFor gives for the sessions before it.
  plans.forEach((plan, i) => expect(plan).toEqual(planFor(ex, history.slice(0, i))))
}

describe('planFor and replay', () => {
  it('starts at the top of the range with no history', () => {
    const ex = exercise()
    expect(planFor(ex, [])).toEqual({ weight: null, repTarget: 12, goUp: false, last: null })
    expect(replay(ex, [])).toHaveLength(1)
    expect(planFor(exercise({ bodyweight: true }), [])).toEqual({
      weight: null,
      repTarget: 12,
      goUp: false,
      last: null,
    })
  })

  it('stays at the weight while building reps', () => {
    const ex = exercise()
    const history = [session(135, [10, 10, 9]), session(135, [12, 12, 11])]
    expect(planFor(ex, history)).toEqual({
      weight: 135,
      repTarget: 12,
      goUp: false,
      last: { count: 2, weight: 135, repTarget: 12 },
    })
    expectReplayMatches(ex, history)
  })

  it('earns +5 on push and +10 on legs for 3 × 12', () => {
    const push = planFor(exercise(), [session(135, [12, 12, 12])])
    expect(push).toMatchObject({ weight: 140, goUp: true })
    const legs = planFor(exercise({ split: 'legs' }), [session(185, [12, 12, 12])])
    expect(legs).toMatchObject({ weight: 195, goUp: true })
  })

  it('keeps an earned weight earned until it is lifted', () => {
    const ex = exercise()
    const earned = session(135, [12, 12, 12])
    const weaker = session(135, [10, 10, 10])
    expect(planFor(ex, [earned, weaker])).toMatchObject({ weight: 140, goUp: true })
    const lifted = session(140, [8, 8, 8])
    expect(planFor(ex, [earned, weaker, lifted])).toMatchObject({ weight: 140, goUp: false })
    expectReplayMatches(ex, [earned, weaker, lifted])
  })

  it('uses a custom 4 × 6–8 target with +2.5', () => {
    const ex = exercise({ targetSets: 4, repMin: 6, repMax: 8, increment: 2.5 })
    expect(planFor(ex, [session(100, [8, 8, 8])])).toMatchObject({ weight: 100, goUp: false })
    const plan = planFor(ex, [session(100, [8, 8, 8, 8])])
    expect(plan).toMatchObject({ weight: 102.5, repTarget: 8, goUp: true })
    expect(hintsFor(rows(null, [0, 0, 0, 0]), [], plan, targetsOf(ex), false)).toEqual(
      Array(4).fill({ weight: 102.5, reps: 6 }),
    )
  })

  it('raises a bodyweight rep target from the lowest counted reps', () => {
    const ex = exercise({ bodyweight: true })
    const first = session(null, [12, 12, 12])
    expect(planFor(ex, [first])).toEqual({
      weight: null,
      repTarget: 14,
      goUp: true,
      last: { count: 3, weight: 0, repTarget: 12 },
    })
    const second = session(null, [15, 15, 15])
    expect(planFor(ex, [first, second])).toMatchObject({ repTarget: 17, goUp: true })
    const third = session(null, [16, 15, 12])
    expect(planFor(ex, [first, second, third])).toMatchObject({ repTarget: 17, goUp: false })
    expectReplayMatches(ex, [first, second, third])
  })
})

describe('assess', () => {
  it('reports the next weight once 3 × 12 is hit at the planned weight', () => {
    const ex = exercise()
    const plan = planFor(ex, [session(135, [12, 12, 11])])
    expect(assess(ex, plan, rows(135, [12, 12, 12]))).toEqual({ earned: true, tookStep: false, next: 140 })
    expect(assess(ex, plan, rows(135, [12, 12, 10]))).toEqual({ earned: false, tookStep: false, next: null })
    // Hitting it below the planned weight doesn't count.
    expect(assess(ex, plan, rows(130, [12, 12, 12])).earned).toBe(false)
  })

  it('notices a step up being taken', () => {
    const ex = exercise()
    const plan = planFor(ex, [session(135, [12, 12, 12])])
    const today: SetRow[] = [...rows(140, [8]), ...rows(null, [0, 0], false)]
    expect(assess(ex, plan, today)).toEqual({ earned: false, tookStep: true, next: null })
    expect(assess(ex, plan, rows(135, [8, 8, 8])).tookStep).toBe(false)
    expect(assess(ex, plan, rows(140, [8, 8, 8], false)).tookStep).toBe(false)
  })

  it('gives the next bodyweight rep target', () => {
    const ex = exercise({ bodyweight: true })
    const plan = planFor(ex, [session(null, [12, 12, 12])])
    expect(assess(ex, plan, rows(null, [16, 15, 14]))).toEqual({ earned: true, tookStep: false, next: 16 })
    expect(assess(ex, plan, rows(null, [14, 14, 13])).earned).toBe(false)
  })
})

describe('hintsFor', () => {
  it('offers last session set by set, then the row above', () => {
    const ex = exercise()
    const previous = rows(135, [10, 9])
    const plan = planFor(ex, [session(135, [10, 9])])
    const today: SetRow[] = [
      { weight: null, reps: null, done: false },
      { weight: 140, reps: null, done: false },
      { weight: null, reps: null, done: false },
    ]
    expect(hintsFor(today, previous, plan, targetsOf(ex), false)).toEqual([
      { weight: 135, reps: 10 },
      { weight: 135, reps: 9 },
      { weight: 140, reps: 9 },
    ])
  })

  it('has nothing to offer with no history', () => {
    const ex = exercise()
    const empty: SetRow[] = Array.from({ length: 2 }, () => ({ weight: null, reps: null, done: false }))
    expect(hintsFor(empty, [], planFor(ex, []), targetsOf(ex), false)).toEqual([
      { weight: null, reps: null },
      { weight: null, reps: null },
    ])
  })

  it('offers the new bodyweight rep target on a step up', () => {
    const ex = exercise({ bodyweight: true })
    const plan = planFor(ex, [session(null, [12, 12, 12])])
    expect(hintsFor(rows(null, [0], false), rows(null, [12]), plan, targetsOf(ex), true)).toEqual([
      { weight: null, reps: 14 },
    ])
  })
})
