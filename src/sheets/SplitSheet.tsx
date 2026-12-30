import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { Sheet } from '../components/Sheet'
import { format } from '../data/dates'
import type { Day } from '../data/dates'
import { dayName } from '../data/labels'
import { listFor } from '../data/lifts'
import { useStore } from '../data/store'
import type { Exercise, Program, Split } from '../data/types'
import { ExerciseBlock } from './ExerciseBlock'
import './SplitSheet.css'

const EXAMPLE: Record<Split, string> = {
  push: 'Bench press',
  pull: 'Barbell row',
  legs: 'Squat',
  mobility: 'Couch stretch',
}

interface SplitSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  split: Split
  /** Which week's list: captured when the sheet opens. */
  program: Program
  day: Day
  isToday: boolean
  /** Changes each time the sheet opens, so transient state starts fresh. */
  session: number
}

export function SplitSheet({ open, onOpenChange, split, program, day, isToday, session }: SplitSheetProps) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={dayName(split, program)}
      description={isToday ? 'Today' : format.fullDate(day)}
      tall
    >
      <SplitList key={session} split={split} program={program} day={day} />
    </Sheet>
  )
}

function SplitList({ split, program, day }: { split: Split; program: Program; day: Day }) {
  const exercises = useStore((state) => state.exercises)
  const addExercise = useStore((state) => state.addExercise)
  const updateExercise = useStore((state) => state.updateExercise)
  const list = listFor(exercises, split, program)

  const [name, setName] = useState('')
  const [removed, setRemoved] = useState<Exercise | null>(null)

  const add = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return
    addExercise(split, name, program)
    setName('')
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  return (
    <>
      {list.length === 0 && (
        <p className="split-empty">
          Add the exercises you do on {dayName(split, program).toLowerCase()}. They stay here for next
          time, and each set you check is saved.
        </p>
      )}

      {list.map((exercise, i) => (
        <ExerciseBlock
          key={exercise.id}
          exercise={exercise}
          day={day}
          isFirst={i === 0}
          isLast={i === list.length - 1}
          onRemove={() => {
            updateExercise(exercise.id, { archived: true })
            setRemoved(exercise)
          }}
        />
      ))}

      {/* Removing keeps the history; undo puts it straight back on the list. */}
      {removed && (
        <button
          className="lift-undo"
          onClick={() => {
            updateExercise(removed.id, { archived: false })
            setRemoved(null)
          }}
        >
          <Undo2 size={16} aria-hidden="true" />
          Undo removing {removed.name}
        </button>
      )}

      <form className="add-exercise" onSubmit={add}>
        <input
          className="lift-input"
          aria-label="New exercise name"
          placeholder={`Add exercise, e.g. ${EXAMPLE[split]}`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
        />
        <button type="submit" className="primary-btn add-exercise-btn" disabled={!name.trim()}>
          Add
        </button>
      </form>
    </>
  )
}
