import { describe, expect, it } from 'vitest'
import { defaultDeadline, formatValue, goalStatus, isBehind } from './lifeGoals'
import { stepsFor, DEFAULT_SKIN_STEPS } from './skin'
import type { LifeGoal } from './types'

function goal(overrides: Partial<LifeGoal> = {}): LifeGoal {
  return {
    id: 'g1',
    name: 'Save money',
    unit: '$',
    start: 0,
    target: 10_000,
    startDay: '2027-01-01',
    deadline: '2027-12-31',
    updates: [],
    createdAt: 0,
    ...overrides,
  }
}

const at = (value: number) => ({ value, day: '2027-07-01', at: 1 })

describe('goalStatus', () => {
  it('measures progress toward a rising target', () => {
    const status = goalStatus(goal({ updates: [at(3200)] }), '2027-03-01')
    expect(status.current).toBe(3200)
    expect(status.fraction).toBeCloseTo(0.32)
    expect(status.reached).toBe(false)
    expect(status.remaining).toBe(6800)
    expect(status.rate?.per).toBe('month')
  })

  it('works for a goal that goes down, like weight', () => {
    const g = goal({ unit: 'lb', start: 189, target: 175, updates: [at(182)] })
    const status = goalStatus(g, '2027-07-02')
    expect(status.fraction).toBeCloseTo(0.5)
    expect(status.remaining).toBe(7)
    // Half the year gone and half the way there: on pace.
    expect(isBehind(g, status)).toBe(false)
  })

  it('flags falling behind the straight-line pace', () => {
    const g = goal({ updates: [at(1000)] })
    const status = goalStatus(g, '2027-07-02')
    expect(status.behind).toBeGreaterThan(3500)
    expect(isBehind(g, status)).toBe(true)
  })

  it('counts a goal as reached once past the target', () => {
    const status = goalStatus(goal({ start: 189, target: 175, updates: [at(174)] }), '2027-05-01')
    expect(status.reached).toBe(true)
    expect(status.fraction).toBe(1)
    expect(status.rate).toBeNull()
  })

  it('never shows progress below zero after moving the wrong way', () => {
    const status = goalStatus(goal({ start: 189, target: 175, updates: [at(192)] }), '2027-02-01')
    expect(status.fraction).toBe(0)
  })

  it('switches to a weekly rate near the deadline', () => {
    expect(goalStatus(goal(), '2027-12-01').rate?.per).toBe('week')
    expect(goalStatus(goal(), '2028-01-05').rate).toBeNull()
  })
})

describe('formatValue', () => {
  it('puts dollars first and other units after', () => {
    expect(formatValue(3200, '$')).toMatch(/^\$3.?200$/)
    expect(formatValue(182.5, 'lb')).toBe('182.5 lb')
    expect(formatValue(12, '')).toBe('12')
  })
})

describe('defaultDeadline', () => {
  it('points December at the end of next year', () => {
    expect(defaultDeadline('2026-12-17')).toBe('2027-12-31')
    expect(defaultDeadline('2027-03-02')).toBe('2027-12-31')
  })
})

describe('stepsFor', () => {
  it('splits the routine by time and skips steps not due that weekday', () => {
    expect(stepsFor(DEFAULT_SKIN_STEPS, 'am', '2027-01-04').map((s) => s.name)).toEqual([
      'Cleanser',
      'Moisturizer',
      'Sunscreen',
    ])
    expect(stepsFor(DEFAULT_SKIN_STEPS, 'pm', '2027-01-04')).toHaveLength(2)
    // 2027-01-04 is a Monday (0); a Tuesday-only step is left out.
    const tuesday = { ...DEFAULT_SKIN_STEPS[0], id: 'x', days: [1] }
    expect(stepsFor([tuesday], 'am', '2027-01-04')).toHaveLength(0)
    expect(stepsFor([tuesday], 'am', '2027-01-05')).toHaveLength(1)
  })
})

describe('fixes from the December bug pass', () => {
  it('never asks for more per week than is left when the deadline is days away', () => {
    const near = goal({ updates: [{ value: 9_300, day: '2027-12-27', at: 1 }] })
    for (const today of ['2027-12-27', '2027-12-30']) {
      const status = goalStatus(near, today)
      expect(status.rate?.per).toBe('week')
      expect(status.rate!.amount).toBeLessThanOrEqual(status.remaining)
    }
    expect(goalStatus(near, '2027-12-30').rate!.amount).toBe(700)
  })

  it('leaves a just-added, unnamed skincare step out of the routine', () => {
    const blank = { id: 'x', time: 'pm' as const, name: '  ', product: '', tip: '', days: [] }
    const named = { ...blank, id: 'y', product: 'Retinol' }
    const pm = stepsFor([...DEFAULT_SKIN_STEPS, blank, named], 'pm', '2027-03-03').map((s) => s.id)
    expect(pm).not.toContain('x')
    expect(pm).toContain('y')
  })
})
