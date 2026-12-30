import type { Session } from './lifts'
import type { Exercise, SetRow } from './types'

// Double progression: work at a weight until every target set reaches the top
// of the rep range, then go up by the increment and climb the range again.
// Bodyweight exercises can't add weight, so their rep target rises instead.

export interface Targets {
  sets: number
  repMin: number
  repMax: number
  increment: number
  /** How far a bodyweight target rises once hit: 2 reps, or 5 seconds when timed. */
  repStep: number
}

export function targetsOf(exercise: Exercise): Targets {
  return {
    sets: exercise.targetSets ?? 3,
    repMin: exercise.repMin ?? 8,
    repMax: exercise.repMax ?? 12,
    increment: exercise.increment ?? (exercise.split === 'legs' ? 10 : 5),
    repStep: exercise.measure === 'seconds' ? 5 : REP_STEP,
  }
}

/** Raising a bodyweight target adds this many reps. */
const REP_STEP = 2

export interface Result {
  /** Target sets met. */
  achieved: boolean
  /** Sets that reached the rep target (at the top weight, for weighted lifts). */
  count: number
  /** Heaviest weight among the sets; 0 for bodyweight. */
  weight: number
  /** For bodyweight: the lowest reps among the sets that counted. */
  floor: number
}

/** How a set of checked rows measures up against a rep target. */
export function measure(sets: SetRow[], bodyweight: boolean, targets: Targets, repTarget: number): Result {
  const done = sets.filter((s) => s.done)
  const weight = bodyweight ? 0 : Math.max(0, ...done.map((s) => s.weight ?? 0))
  const working = bodyweight ? done : done.filter((s) => (s.weight ?? 0) === weight)
  const hits = working
    .map((s) => s.reps ?? 0)
    .filter((r) => r >= repTarget)
    .sort((a, b) => b - a)
  const counted = hits.slice(0, targets.sets)
  return {
    achieved: counted.length >= targets.sets,
    count: hits.length,
    weight,
    floor: counted.length ? counted[counted.length - 1] : 0,
  }
}

export interface Plan {
  /** Weight to lift, for weighted exercises with history. */
  weight: number | null
  /** Reps every target set should reach. */
  repTarget: number
  /** The previous session earned a step up that hasn't been taken yet. */
  goUp: boolean
  /** How the last session went against the target it had. */
  last: { count: number; weight: number; repTarget: number } | null
}

/** Where hitting the target leads: the next weight, or for bodyweight the next
 * rep target, from the weight lifted or the lowest reps that counted. */
export function stepFrom(targets: Targets, bodyweight: boolean, from: number): number {
  return bodyweight ? from + targets.repStep : from + targets.increment
}

/**
 * Replays the sessions (oldest first) in one pass: the plan each one was
 * working toward, then the plan for the next session, so one more than there
 * are sessions.
 */
export function replay(exercise: Exercise, history: Session[]): Plan[] {
  const targets = targetsOf(exercise)
  const plans: Plan[] = [{ weight: null, repTarget: targets.repMax, goUp: false, last: null }]
  // The heaviest weight ever earned stays earned until it is actually lifted.
  let earned = 0
  for (const session of history) {
    const before = plans[plans.length - 1]
    if (exercise.bodyweight) {
      const result = measure(session.sets, true, targets, before.repTarget)
      const repTarget = result.achieved ? stepFrom(targets, true, result.floor) : before.repTarget
      plans.push({
        weight: null,
        repTarget,
        goUp: repTarget > before.repTarget,
        last: { count: result.count, weight: 0, repTarget: before.repTarget },
      })
      continue
    }
    const result = measure(session.sets, false, targets, targets.repMax)
    if (result.achieved) earned = Math.max(earned, stepFrom(targets, false, result.weight))
    const goUp = earned > result.weight
    plans.push({
      weight: goUp ? earned : result.weight,
      repTarget: targets.repMax,
      goUp,
      last: { count: result.count, weight: result.weight, repTarget: targets.repMax },
    })
  }
  return plans
}

/** What to aim for in the next session, given the sessions before it (oldest first). */
export function planFor(exercise: Exercise, history: Session[]): Plan {
  return replay(exercise, history).at(-1)!
}

export interface Hint {
  weight: number | null
  reps: number | null
}

/**
 * Placeholder numbers for each row. When a step up is due, the new weight (or
 * rep target); otherwise the same set last session, else whatever the row
 * above holds.
 */
export function hintsFor(
  rows: SetRow[],
  previousSets: SetRow[],
  plan: Plan,
  targets: Targets,
  bodyweight: boolean,
): Hint[] {
  const hints: Hint[] = []
  rows.forEach((_, i) => {
    if (plan.goUp) {
      hints.push(
        bodyweight
          ? { weight: null, reps: plan.repTarget }
          : { weight: plan.weight, reps: targets.repMin },
      )
      return
    }
    const last = previousSets[i]
    const above =
      i > 0
        ? { weight: rows[i - 1].weight ?? hints[i - 1].weight, reps: rows[i - 1].reps ?? hints[i - 1].reps }
        : null
    hints.push({
      weight: last?.weight ?? above?.weight ?? null,
      reps: last?.reps ?? above?.reps ?? null,
    })
  })
  return hints
}

export interface Assessment {
  /** Today's checked sets hit the target (at the planned weight, for weighted lifts). */
  earned: boolean
  /** Checked a set at the new weight today: the step up has been taken. */
  tookStep: boolean
  /** Once earned, next session's weight, or rep target for bodyweight. */
  next: number | null
}

/** How today's rows measure up against the plan. */
export function assess(exercise: Exercise, plan: Plan, rows: SetRow[]): Assessment {
  const targets = targetsOf(exercise)
  const bodyweight = exercise.bodyweight
  const today = measure(rows, bodyweight, targets, plan.repTarget)
  const atPlan = today.weight >= (plan.weight ?? 0)
  const earned = today.achieved && (bodyweight || atPlan)
  return {
    earned,
    tookStep: plan.goUp && !bodyweight && rows.some((r) => r.done) && atPlan,
    next: earned ? stepFrom(targets, bodyweight, bodyweight ? today.floor : today.weight) : null,
  }
}

/** "3 × 8–12", "2 × 8", "3 × 14" for a bodyweight target, "2 × 40 sec" when timed. */
export function describeTarget(exercise: Exercise, plan: Plan): string {
  const targets = targetsOf(exercise)
  const unit = exercise.measure === 'seconds' ? ' sec' : ''
  if (exercise.bodyweight) return `${targets.sets} × ${plan.repTarget}${unit}`
  const range =
    targets.repMin === targets.repMax ? `${targets.repMax}` : `${targets.repMin}–${targets.repMax}`
  return `${targets.sets} × ${range}${unit}`
}
