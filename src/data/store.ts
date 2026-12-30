import { toast } from 'sonner'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { StateStorage } from 'zustand/middleware'
import type { Day } from './dates'
import { cleanName, exerciseKey, newId } from './ids'
import { FUNCTIONAL_EXERCISES } from './functional'
import { programOf } from './labels'
import { repsDone } from './lifts'
import { migrate, STORAGE_KEY, VERSION } from './migrations'
import { DEFAULT_SKIN_STEPS } from './skin'
import type {
  BasicEntry,
  Entry,
  Exercise,
  Goals,
  LifeGoal,
  Program,
  SavedState,
  SetRow,
  SkinStep,
  SkinTime,
  Split,
  Todo,
} from './types'


export const DEFAULT_GOALS: Goals = {
  water: 64,
  waterStep: 8,
  meals: 3,
  workouts: 4,
  shampooDays: [0, 3],
}

interface Store extends SavedState {
  log: (kind: BasicEntry['kind'], amount: number, day: Day) => Entry
  addExercise: (split: Split, name: string, program?: Program) => Exercise
  /** Which week the workout lists show. */
  setWeek: (week: Program) => void
  updateExercise: (
    id: string,
    patch: Partial<Omit<Exercise, 'id' | 'split'>>,
  ) => void
  moveExercise: (id: string, by: -1 | 1) => void
  /** Saves an exercise's set rows for a day, creating or clearing its entry. */
  saveSets: (exercise: Exercise, day: Day, sets: SetRow[]) => void
  remove: (id: string) => void
  setGoals: (patch: Partial<Goals>) => void
  replaceAll: (data: { entries: Entry[]; exercises: Exercise[] }) => void
  /** Checks a skincare step off for a day, or unchecks it. */
  toggleSkinStep: (stepId: string, day: Day) => void
  /** Checks off every step given that isn't already done. */
  completeSkinSteps: (stepIds: string[], day: Day) => void
  addSkinStep: (time: SkinTime) => SkinStep
  updateSkinStep: (id: string, patch: Partial<Omit<SkinStep, 'id'>>) => void
  moveSkinStep: (id: string, by: -1 | 1) => void
  removeSkinStep: (id: string) => void
  /** Puts a removed step back at its old place in the routine. */
  restoreSkinStep: (step: SkinStep, index: number) => void
  addLifeGoal: (goal: Omit<LifeGoal, 'id' | 'updates' | 'createdAt'>) => LifeGoal
  updateLifeGoal: (id: string, patch: Partial<Omit<LifeGoal, 'id' | 'updates' | 'createdAt'>>) => void
  /** Records where a goal stands now. Same-day updates replace each other. */
  recordGoal: (id: string, value: number, day: Day) => void
  removeLifeGoal: (id: string) => void
  addTodo: (text: string) => void
  toggleTodo: (id: string) => void
  /** Removes checked to-dos and returns them with their places, so they can be put back. */
  clearDoneTodos: () => ClearedTodo[]
  restoreTodos: (cleared: ClearedTodo[]) => void
  erase: () => void
}

/** A to-do removed by "Clear done", with where it sat, for undo. */
export interface ClearedTodo {
  todo: Todo
  index: number
}

// Set when stored data fails to load or migrate. The store then starts empty,
// and saving that would overwrite everything the person has logged, so
// nothing is written for the rest of the session.
let hydrationFailed = false

const guarded: StateStorage = {
  getItem: (name) => localStorage.getItem(name),
  setItem: (name, value) => {
    if (!hydrationFailed) localStorage.setItem(name, value)
  },
  removeItem: (name) => {
    if (!hydrationFailed) localStorage.removeItem(name)
  },
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      entries: [],
      exercises: FUNCTIONAL_EXERCISES,
      week: 'regular',
      goals: DEFAULT_GOALS,
      skinSteps: DEFAULT_SKIN_STEPS,
      lifeGoals: [],
      todos: [],
      log: (kind, amount, day) => {
        const entry: Entry = { id: newId(), kind, amount, day, at: Date.now() }
        set((state) => ({ entries: [...state.entries, entry] }))
        return entry
      },
      addExercise: (split, name, program = 'regular') => {
        const existing = get().exercises.find(
          (e) =>
            e.split === split &&
            programOf(e) === program &&
            exerciseKey(e.name) === exerciseKey(name),
        )
        // Already on the list: nothing to add.
        if (existing && !existing.archived) return existing
        // Adding a removed exercise back brings its history with it.
        if (existing) {
          const revived = { ...existing, archived: false }
          set((state) => ({
            exercises: [...state.exercises.filter((e) => e.id !== existing.id), revived],
          }))
          return revived
        }
        const exercise: Exercise = {
          id: newId(),
          split,
          name: cleanName(name),
          bodyweight: false,
          archived: false,
          program,
        }
        set((state) => ({ exercises: [...state.exercises, exercise] }))
        return exercise
      },
      updateExercise: (id, patch) =>
        set((state) => ({
          exercises: state.exercises.map((e) =>
            e.id === id ? { ...e, ...patch, name: cleanName(patch.name ?? e.name) } : e,
          ),
        })),
      moveExercise: (id, by) =>
        set((state) => {
          // Moves past the neighbour on the same day's list, skipping removed ones.
          const list = [...state.exercises]
          const from = list.findIndex((e) => e.id === id)
          if (from < 0) return state
          const { split } = list[from]
          const program = programOf(list[from])
          const other = (e: Exercise) => e.split !== split || programOf(e) !== program || e.archived
          let to = from + by
          while (to >= 0 && to < list.length && other(list[to])) to += by
          if (to < 0 || to >= list.length) return state
          ;[list[from], list[to]] = [list[to], list[from]]
          return { exercises: list }
        }),
      saveSets: (exercise, day, sets) =>
        set((state) => {
          const others = state.entries.filter(
            (e) => !(e.kind === 'lift' && e.day === day && e.lift?.exerciseId === exercise.id),
          )
          const current = state.entries.find(
            (e) => e.kind === 'lift' && e.day === day && e.lift?.exerciseId === exercise.id,
          )
          // Untouched rows are kept so an added set survives before it is typed in;
          // only checked sets count anywhere else.
          if (sets.length === 0) return { entries: others }
          const entry: Entry = {
            id: current?.id ?? newId(),
            kind: 'lift',
            amount: repsDone(sets),
            day,
            at: current?.at ?? Date.now(),
            lift: {
              exerciseId: exercise.id,
              split: exercise.split,
              name: exercise.name,
              bodyweight: exercise.bodyweight,
              sets,
              program: exercise.program,
              measure: exercise.measure,
            },
          }
          return { entries: [...others, entry] }
        }),
      remove: (id) => set((state) => ({ entries: state.entries.filter((e) => e.id !== id) })),
      setGoals: (patch) => set((state) => ({ goals: { ...state.goals, ...patch } })),
      setWeek: (week) => set({ week }),
      replaceAll: ({ entries, exercises }) => set({ entries, exercises }),
      toggleSkinStep: (stepId, day) =>
        set((state) => {
          const done = state.entries.filter(
            (e) => e.kind === 'skin' && e.day === day && e.stepId === stepId,
          )
          if (done.length > 0) return { entries: state.entries.filter((e) => !done.includes(e)) }
          const entry: Entry = { id: newId(), kind: 'skin', stepId, amount: 1, day, at: Date.now() }
          return { entries: [...state.entries, entry] }
        }),
      completeSkinSteps: (stepIds, day) =>
        set((state) => {
          const done = new Set(
            state.entries.flatMap((e) => (e.kind === 'skin' && e.day === day ? [e.stepId] : [])),
          )
          const now = Date.now()
          const added: Entry[] = stepIds
            .filter((id) => !done.has(id))
            .map((stepId) => ({ id: newId(), kind: 'skin', stepId, amount: 1, day, at: now }))
          return added.length ? { entries: [...state.entries, ...added] } : state
        }),
      addSkinStep: (time) => {
        const step: SkinStep = { id: newId(), time, name: '', product: '', tip: '', days: [] }
        set((state) => ({ skinSteps: [...state.skinSteps, step] }))
        return step
      },
      updateSkinStep: (id, patch) =>
        set((state) => ({
          skinSteps: state.skinSteps.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        })),
      moveSkinStep: (id, by) =>
        set((state) => {
          // Moves past the neighbour in the same routine.
          const list = [...state.skinSteps]
          const from = list.findIndex((s) => s.id === id)
          if (from < 0) return state
          const { time } = list[from]
          let to = from + by
          while (to >= 0 && to < list.length && list[to].time !== time) to += by
          if (to < 0 || to >= list.length) return state
          ;[list[from], list[to]] = [list[to], list[from]]
          return { skinSteps: list }
        }),
      // Days it was checked off stay in the entries; nothing shows them once the step is gone.
      removeSkinStep: (id) =>
        set((state) => ({ skinSteps: state.skinSteps.filter((s) => s.id !== id) })),
      restoreSkinStep: (step, index) =>
        set((state) => {
          if (state.skinSteps.some((s) => s.id === step.id)) return state
          const list = [...state.skinSteps]
          list.splice(Math.min(index, list.length), 0, step)
          return { skinSteps: list }
        }),
      addLifeGoal: (fields) => {
        const goal: LifeGoal = {
          ...fields,
          name: cleanName(fields.name),
          unit: fields.unit.trim(),
          id: newId(),
          updates: [],
          createdAt: Date.now(),
        }
        set((state) => ({ lifeGoals: [...state.lifeGoals, goal] }))
        return goal
      },
      updateLifeGoal: (id, patch) =>
        set((state) => ({
          lifeGoals: state.lifeGoals.map((g) => (g.id === id ? { ...g, ...patch } : g)),
        })),
      recordGoal: (id, value, day) =>
        set((state) => ({
          lifeGoals: state.lifeGoals.map((g) =>
            g.id === id
              ? {
                  ...g,
                  updates: [...g.updates.filter((u) => u.day !== day), { value, day, at: Date.now() }],
                }
              : g,
          ),
        })),
      removeLifeGoal: (id) =>
        set((state) => ({ lifeGoals: state.lifeGoals.filter((g) => g.id !== id) })),
      addTodo: (text) => {
        const todo: Todo = { id: newId(), text: cleanName(text), done: false, at: Date.now() }
        if (todo.text) set((state) => ({ todos: [...state.todos, todo] }))
      },
      toggleTodo: (id) =>
        set((state) => ({
          todos: state.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
        })),
      clearDoneTodos: () => {
        const cleared = get()
          .todos.map((todo, index) => ({ todo, index }))
          .filter(({ todo }) => todo.done)
        set((state) => ({ todos: state.todos.filter((t) => !t.done) }))
        return cleared
      },
      // Each goes back to the place it had, lowest first so the places line up.
      restoreTodos: (cleared) =>
        set((state) => {
          const list = [...state.todos]
          for (const { todo, index } of [...cleared].sort((a, b) => a.index - b.index)) {
            if (!list.some((t) => t.id === todo.id)) list.splice(Math.min(index, list.length), 0, todo)
          }
          return { todos: list }
        }),
      erase: () => set({ entries: [] }),
    }),
    {
      name: STORAGE_KEY,
      version: VERSION,
      storage: createJSONStorage(() => guarded),
      migrate,
      partialize: (state): Partial<SavedState> => ({
        entries: state.entries,
        exercises: state.exercises,
        goals: state.goals,
        skinSteps: state.skinSteps,
        lifeGoals: state.lifeGoals,
        todos: state.todos,
        week: state.week,
      }),
      // Goals saved before a setting existed pick up its default.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<SavedState>
        return {
          ...current,
          ...saved,
          goals: { ...DEFAULT_GOALS, ...saved.goals },
          // Saved before skincare and goals existed.
          skinSteps: saved.skinSteps ?? DEFAULT_SKIN_STEPS,
          lifeGoals: saved.lifeGoals ?? [],
          todos: saved.todos ?? [],
          week: saved.week ?? 'regular',
        }
      },
      onRehydrateStorage: () => (_state, error) => {
        if (!error) return
        hydrationFailed = true
        console.error('Could not load saved data', error)
        // Stays up until dismissed: the person needs to know before logging more.
        toast.error("Your saved data couldn't be loaded", {
          id: 'load-failed',
          description: "Nothing will be overwritten, and changes made now won't be saved.",
          duration: Infinity,
        })
      },
    },
  ),
)
