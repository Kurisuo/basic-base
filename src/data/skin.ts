import { weekdayOf } from './dates'
import type { Day } from './dates'
import type { Entry, SkinEntry, SkinStep, SkinTime } from './types'

// The starting routine, built around the three products in use: thinnest to
// thickest, sunscreen last in the morning, and no sunscreen at night, when it
// protects nothing.
export const DEFAULT_SKIN_STEPS: SkinStep[] = [
  {
    id: 'am-cleanse',
    time: 'am',
    name: 'Cleanser',
    product: 'Neutrogena Hydro Boost Gel Cleanser',
    tip: 'Lukewarm water. If your skin feels tight, a water rinse is enough this morning.',
    days: [],
  },
  {
    id: 'am-moisturize',
    time: 'am',
    name: 'Moisturizer',
    product: 'Purito Oat Calming Gel Cream',
    tip: 'A thin layer, then give it a minute to settle before sunscreen.',
    days: [],
  },
  {
    id: 'am-spf',
    time: 'am',
    name: 'Sunscreen',
    product: 'Birch Juice UV Lock SPF 50',
    tip: 'Two finger-lengths for face and neck. Reapply every 2 hours outdoors.',
    days: [],
  },
  {
    id: 'pm-cleanse',
    time: 'pm',
    name: 'Cleanser',
    product: 'Neutrogena Hydro Boost Gel Cleanser',
    tip: 'Massage for about a minute to lift the day’s sunscreen.',
    days: [],
  },
  {
    id: 'pm-moisturize',
    time: 'pm',
    name: 'Moisturizer',
    product: 'Purito Oat Calming Gel Cream',
    tip: 'Can go a little thicker at night. No sunscreen needed.',
    days: [],
  },
]

/** Morning until 3pm, night after. */
export function timeOfDay(now: Date): SkinTime {
  return now.getHours() < 15 ? 'am' : 'pm'
}

/** The steps for one time of day that apply on `day`, in routine order. */
export function stepsFor(steps: SkinStep[], time: SkinTime, day: Day): SkinStep[] {
  const weekday = weekdayOf(day)
  return steps.filter(
    (s) =>
      s.time === time &&
      // A step just added and not yet named isn't part of the routine.
      (s.name.trim() !== '' || s.product.trim() !== '') &&
      (s.days.length === 0 || s.days.includes(weekday)),
  )
}

export function isSkin(entry: Entry): entry is SkinEntry {
  return entry.kind === 'skin'
}

/** Ids of the steps checked off among a day's entries. */
export function doneStepIds(dayEntries: Entry[]): Set<string> {
  const ids = new Set<string>()
  for (const entry of dayEntries) if (isSkin(entry)) ids.add(entry.stepId)
  return ids
}
