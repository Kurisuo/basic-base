import type { Exercise, Lift, Program, Split } from './types'

export const SPLIT_NAME: Record<Split, string> = {
  push: 'Push day',
  pull: 'Pull day',
  legs: 'Legs day',
  mobility: 'Morning mobility',
}

export const SPLIT_SHORT: Record<Split, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  mobility: 'Mobility',
}

/** The workout days each week shows, in order. Morning mobility isn't one of
 * them: it's daily, with its own card on Today. Its list is stored with the
 * functional exercises. */
export const PROGRAM_SPLITS: Record<Program, readonly Split[]> = {
  regular: ['push', 'pull', 'legs'],
  functional: ['push', 'pull', 'legs'],
}

export const PROGRAM_NAME: Record<Program, string> = {
  regular: 'Regular',
  functional: 'Functional',
}

export function programOf(item: Exercise | Lift): Program {
  return item.program ?? 'regular'
}

/** "Push day", "Functional push day", "Functional legs & abs day", "Morning mobility". */
export function dayName(split: Split, program: Program): string {
  if (split === 'mobility') return SPLIT_NAME.mobility
  if (program === 'regular') return SPLIT_NAME[split]
  return `Functional ${split === 'legs' ? 'legs & abs' : split} day`
}

/** The tile label: "Push", or "Legs & abs" in the functional week. */
export function dayShort(split: Split, program: Program): string {
  return program === 'functional' && split === 'legs' ? 'Legs & abs' : SPLIT_SHORT[split]
}

export function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}
