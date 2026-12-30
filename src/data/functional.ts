import type { Exercise, Split } from './types'

// The functional week: movements for steep hills, forest trails, a loaded
// backpack and long hours at a keyboard. Unilateral moves and stretches are
// done on both sides, which the note says.

interface Item {
  name: string
  sets: number
  /** Reps, or seconds when timed. A range is [min, max]. */
  target: number | [number, number]
  weighted?: boolean
  timed?: boolean
  /** Pounds added once the target is hit; 5 unless said. */
  increment?: number
  note: string
}

const DAYS: Record<Split, Item[]> = {
  push: [
    { name: 'Single-arm dumbbell overhead press', sets: 2, target: 8, weighted: true, note: 'Overhead strength, shoulder stability and core control. Each side.' },
    { name: 'Push-up plus', sets: 2, target: 15, note: 'Serratus anterior and shoulder blade movement.' },
    { name: 'Pallof press', sets: 2, target: 12, weighted: true, note: 'Your core resisting unwanted rotation. Each side.' },
    { name: 'Dumbbell wrist extensions', sets: 2, target: 15, weighted: true, increment: 2.5, note: 'Neglected wrist extensors, useful after long hours programming.' },
    { name: 'Cable external rotations', sets: 2, target: 15, weighted: true, increment: 2.5, note: 'Rotator cuff and shoulder stability. Each side.' },
  ],
  pull: [
    { name: 'Standing single-arm cable row', sets: 3, target: 10, weighted: true, note: 'Back strength while challenging torso stability. Each side.' },
    { name: 'Suitcase carry', sets: 2, target: 40, weighted: true, timed: true, note: 'Grip, obliques and lower-back stabilizers. Each side.' },
    { name: 'Forearm pronation and supination', sets: 2, target: 12, weighted: true, increment: 2.5, note: 'Rotational strength for everyday wrist and forearm movements.' },
    { name: 'Dead hang', sets: 2, target: 30, timed: true, note: 'Grip endurance and overhead tolerance.' },
    { name: "Farmer's walk", sets: 2, target: 40, weighted: true, timed: true, note: 'Carrying heavy things; builds traps and forearms.' },
  ],
  legs: [
    { name: 'Dumbbell step-up', sets: 2, target: 8, weighted: true, note: "Single-leg strength for climbing UCSC's hills. Each side." },
    { name: 'Slow step-down', sets: 2, target: 8, note: 'Knee control going down steep hills and stairs. Each side.' },
    { name: 'Lateral lunge', sets: 2, target: 10, note: 'Inner thighs and sideways movement. Each side.' },
    { name: 'Seated calf raise', sets: 3, target: 15, weighted: true, note: 'The soleus, which drives walking and uphill push.' },
    { name: 'Tibialis raise', sets: 3, target: 20, note: 'Front of the shins and foot control.' },
    { name: 'Single-leg Romanian deadlift', sets: 2, target: 8, weighted: true, note: 'Balance and hip stability on uneven ground. Each side.' },
    { name: 'Bird dog', sets: 2, target: 10, note: 'Lower-back endurance and spinal stability. Each side.' },
    { name: '45-degree back extension', sets: 2, target: 12, note: 'Posterior chain and spinal erectors.' },
    { name: 'Banded ankle inversion and eversion', sets: 2, target: 15, note: 'Side-to-side ankle stability. Each side.' },
  ],
  // About 10 to 15 minutes, after warming up.
  mobility: [
    { name: 'Wrist circles', sets: 1, target: 10, note: 'Wrist mobility. 10 each direction.' },
    { name: 'Wrist flexor stretch', sets: 1, target: 30, timed: true, note: 'Forearm flexibility after keyboard use. Each side.' },
    { name: 'Wrist extensor stretch', sets: 1, target: 30, timed: true, note: 'The other side of the forearm. Each side.' },
    { name: 'Cat-cow', sets: 1, target: 10, note: 'Controlled spinal movement after sitting.' },
    { name: 'Open book stretch', sets: 1, target: 8, note: 'Upper-back rotation. Each side.' },
    { name: '90/90 hip switches', sets: 1, target: 10, note: 'Internal and external hip rotation.' },
    { name: 'Couch stretch', sets: 1, target: 30, timed: true, note: 'Hip flexors and quads after sitting through lectures. Each side.' },
    { name: 'Knee-to-wall ankle rocks', sets: 1, target: 10, note: 'Ankle mobility for squats and hills. Each side.' },
    { name: 'Deep squat hold', sets: 1, target: [30, 60], timed: true, note: 'Flexibility across hips, knees and ankles.' },
    { name: 'Single-leg balance', sets: 1, target: 30, timed: true, note: 'Stability on uneven forest trails. Each side.' },
    { name: 'Bent-knee calf stretch', sets: 1, target: 30, timed: true, note: 'Lower-calf flexibility and ankle range. Each side.' },
  ],
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** The functional week's lists, with stable ids so they're only ever added once. */
export const FUNCTIONAL_EXERCISES: Exercise[] = (Object.keys(DAYS) as Split[]).flatMap((split) =>
  DAYS[split].map((item) => {
    const [repMin, repMax] = Array.isArray(item.target) ? item.target : [item.target, item.target]
    return {
      id: `fn-${split}-${slug(item.name)}`,
      split,
      name: item.name.charAt(0).toUpperCase() + item.name.slice(1),
      bodyweight: !item.weighted,
      archived: false,
      program: 'functional' as const,
      measure: item.timed ? ('seconds' as const) : ('reps' as const),
      note: item.note,
      targetSets: item.sets,
      repMin,
      repMax,
      increment: item.increment ?? 5,
    }
  }),
)
