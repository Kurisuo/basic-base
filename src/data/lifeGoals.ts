import { daysBetween } from './dates'
import type { Day } from './dates'
import type { LifeGoal } from './types'

const DAYS_PER_MONTH = 30.44

/** Where the goal stands now: the latest update, or where it started. */
export function currentValue(goal: LifeGoal): number {
  return goal.updates.at(-1)?.value ?? goal.start
}

export interface GoalStatus {
  current: number
  /** Share of the way from start to target, 0 to 1. */
  fraction: number
  reached: boolean
  /** How far behind the straight line from start to target; 0 or less is on pace. */
  behind: number
  /** Distance left to the target. */
  remaining: number
  daysLeft: number
  /** What has to happen each month (or week, when under two months remain). */
  rate: { amount: number; per: 'month' | 'week' } | null
}

// Pace is the straight line from the start value on the start day to the
// target on the deadline: where you'd be today if progress were even. Works
// for goals that go down, like weight, as well as up.
export function goalStatus(goal: LifeGoal, today: Day): GoalStatus {
  const current = currentValue(goal)
  const span = goal.target - goal.start
  const direction = Math.sign(span)
  const progressed = span === 0 ? 1 : (current - goal.start) / span
  const fraction = Math.min(1, Math.max(0, progressed))
  const reached = direction === 0 || (current - goal.target) * direction >= 0

  const totalDays = daysBetween(goal.startDay, goal.deadline)
  const elapsed = Math.min(Math.max(daysBetween(goal.startDay, today), 0), Math.max(totalDays, 0))
  const expectedFraction = totalDays <= 0 ? 1 : elapsed / totalDays
  const expected = goal.start + span * expectedFraction
  const behind = reached ? 0 : (expected - current) * direction

  const remaining = reached ? 0 : Math.abs(goal.target - current)
  const daysLeft = daysBetween(today, goal.deadline)
  let rate: GoalStatus['rate'] = null
  if (!reached && daysLeft > 0) {
    // Under a week left, the whole remainder is this week's amount, never more.
    rate =
      daysLeft < 60
        ? { amount: Math.min(remaining, remaining / (daysLeft / 7)), per: 'week' }
        : { amount: remaining / (daysLeft / DAYS_PER_MONTH), per: 'month' }
  }
  return { current, fraction, reached, behind, remaining, daysLeft, rate }
}

const whole = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })
const oneDecimal = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 })

/** "$3,200", "182 lb", "12.5 mi"; money rounds to whole dollars. */
export function formatValue(value: number, unit: string): string {
  const u = unit.trim()
  if (u === '$') return `${value < 0 ? '-' : ''}$${whole.format(Math.abs(value))}`
  const number = oneDecimal.format(value)
  return u ? `${number} ${u}` : number
}

/** Under a hundredth of the goal's size counts as on pace. */
export function isBehind(goal: LifeGoal, status: GoalStatus): boolean {
  return status.behind > Math.abs(goal.target - goal.start) * 0.01
}

// New Year's goals: in December the default is the end of next year.
export function defaultDeadline(today: Day): Day {
  const [year, month] = today.split('-').map(Number)
  return `${month === 12 ? year + 1 : year}-12-31`
}
