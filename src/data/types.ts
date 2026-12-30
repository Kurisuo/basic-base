import type { Day } from './dates'

export type Split = 'push' | 'pull' | 'legs' | 'mobility'

/** Which week's lists an exercise belongs to. Missing means regular. */
export type Program = 'regular' | 'functional'

/** What the reps column counts. Missing means reps. */
export type Measure = 'reps' | 'seconds'

/** An exercise on a day's list. It stays there until removed. */
export interface Exercise {
  id: string
  split: Split
  name: string
  /** Bodyweight exercises log reps only. */
  bodyweight: boolean
  /** Removed from its day's list; its history is kept. */
  archived: boolean
  /** Progression target; missing values fall back to defaults (see targetsOf). */
  targetSets?: number
  repMin?: number
  repMax?: number
  /** Pounds added when the target is hit. */
  increment?: number
  program?: Program
  /** Seconds for holds, carries and stretches. */
  measure?: Measure
  /** What the exercise is for, or "each side": shown under its name. */
  note?: string
}

/** One set row. Values stay null until typed; only checked sets count. */
export interface SetRow {
  weight: number | null
  reps: number | null
  done: boolean
}

/** An exercise as done on one day: one entry per exercise per day. */
export interface Lift {
  exerciseId: string
  split: Split
  /** The name when logged, so history reads right even after a rename. */
  name: string
  bodyweight: boolean
  sets: SetRow[]
  program?: Program
  measure?: Measure
}

interface EntryBase {
  id: string
  /** Ounces for water, 1 for a meal or a wash, reps in checked sets for a lift. */
  amount: number
  day: Day
  at: number
}

export interface BasicEntry extends EntryBase {
  kind: 'water' | 'meal' | 'shampoo'
}

export type SkinTime = 'am' | 'pm'

/** One step of a skincare routine done on one day. Amount is always 1. */
export interface SkinEntry extends EntryBase {
  kind: 'skin'
  stepId: string
}

export interface LiftEntry extends EntryBase {
  kind: 'lift'
  lift: Lift
}

// Everything logged is an entry: totals, history and undo all derive from this
// list, and it is the shape a backend will store later.
export type Entry = BasicEntry | LiftEntry | SkinEntry

export type Kind = Entry['kind']

export interface Goals {
  /** Ounces per day. */
  water: number
  /** Ounces added by one tap. */
  waterStep: number
  /** Meals per day. */
  meals: number
  /** Workout days per week. */
  workouts: number
  /** Medicated shampoo days, as weekdays with Monday = 0. */
  shampooDays: number[]
}

/** A step in the morning or night skincare routine. */
export interface SkinStep {
  id: string
  time: SkinTime
  name: string
  product: string
  /** A short how-to shown under the step. */
  tip: string
  /** Weekdays it applies, Monday = 0. Empty means every day. */
  days: number[]
}

/** A value recorded against a goal on a day. */
export interface GoalUpdate {
  value: number
  day: Day
  at: number
}

/** A number to reach by a date, like savings or bodyweight. */
export interface LifeGoal {
  id: string
  name: string
  /** Shown with values: "$" goes before the number, anything else after. */
  unit: string
  start: number
  target: number
  startDay: Day
  deadline: Day
  /** Oldest first; the last one is where the goal stands. */
  updates: GoalUpdate[]
  createdAt: number
}

export interface Todo {
  id: string
  text: string
  done: boolean
  at: number
}

/** What is written to storage. */
export interface SavedState {
  entries: Entry[]
  exercises: Exercise[]
  goals: Goals
  skinSteps: SkinStep[]
  lifeGoals: LifeGoal[]
  todos: Todo[]
  /** The week the workout lists show: regular or functional. */
  week: Program
}
