import { Menu } from '@base-ui/react/menu'
import { ArrowUp, Check, MoreHorizontal, Plus } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { NumberInput } from '../components/NumberInput'
import { Stepper } from '../components/Stepper'
import type { Day } from '../data/dates'
import { exerciseKey } from '../data/ids'
import { dayName, programOf } from '../data/labels'
import { describeSet, doneSets, liftOn, previousLift, sessionsOf } from '../data/lifts'
import { assess, describeTarget, hintsFor, planFor, targetsOf } from '../data/progression'
import type { Assessment, Plan, Targets } from '../data/progression'
import { useLiftHistory } from '../data/selectors'
import { useStore } from '../data/store'
import type { Exercise, SetRow } from '../data/types'

interface ExerciseBlockProps {
  exercise: Exercise
  day: Day
  isFirst: boolean
  isLast: boolean
  onRemove: () => void
}

// One exercise, Hevy style: a row per set with last session's numbers beside it.
// Leave a field empty and checking the set uses last session's number.
export function ExerciseBlock({ exercise, day, isFirst, isLast, onRemove }: ExerciseBlockProps) {
  const lifts = useLiftHistory(exercise.id)
  const saveSets = useStore((state) => state.saveSets)
  const updateExercise = useStore((state) => state.updateExercise)
  const moveExercise = useStore((state) => state.moveExercise)

  const bodyweight = exercise.bodyweight
  const targets = useMemo(() => targetsOf(exercise), [exercise])
  // Typing a number saves the set rows, so this reruns on every keystroke.
  // It only looks at this exercise's own entries.
  const { previousSets, plan, rows, hints } = useMemo(() => {
    const previous = previousLift(lifts, exercise.id, day)
    const previousSets = previous ? doneSets(previous.lift) : []
    const planned = planFor(exercise, sessionsOf(lifts).filter((s) => s.day < day))
    // Morning mobility is stretching: hold the target, nothing to step up.
    const plan = exercise.split === 'mobility' ? { ...planned, goUp: false } : planned
    const rows: SetRow[] =
      liftOn(lifts, exercise.id, day)?.lift.sets ??
      Array.from({ length: previousSets.length || targets.sets }, () => ({
        weight: null,
        reps: null,
        done: false,
      }))
    // An exercise that came with a set target (the functional week) starts
    // from it the first time, so a hold or stretch is one tap to log.
    const hints = hintsFor(rows, previousSets, plan, targets, exercise.bodyweight).map((h) =>
      h.reps === null && exercise.repMax !== undefined ? { ...h, reps: exercise.repMax } : h,
    )
    return { previousSets, plan, rows, hints }
  }, [lifts, exercise, day, targets])

  const unit = exercise.measure === 'seconds' ? ' sec' : ''
  const range =
    targets.repMin === targets.repMax ? `${targets.repMax}` : `${targets.repMin}–${targets.repMax}`
  const readout =
    exercise.split === 'mobility'
      ? { text: `Target ${targets.sets} × ${range}${unit}`, up: false }
      : readoutFor(bodyweight, targets, plan, assess(exercise, plan, rows), describeTarget(exercise, plan), unit)
  const [editingTarget, setEditingTarget] = useState(false)

  const weightRefs = useRef<(HTMLInputElement | null)[]>([])
  const repsRefs = useRef<(HTMLInputElement | null)[]>([])
  const save = (next: SetRow[]) => saveSets(exercise, day, next)
  const patch = (i: number, change: Partial<SetRow>) =>
    save(
      rows.map((row, j) => {
        if (j !== i) return row
        const next = { ...row, ...change }
        // Clearing a number on a checked set leaves it incomplete, so it stops
        // counting until it's checked again.
        const incomplete = next.reps === null || (!bodyweight && next.weight === null)
        return next.done && incomplete ? { ...next, done: false } : next
      }),
    )

  const toggle = (i: number) => {
    const row = rows[i]
    if (row.done) return patch(i, { done: false })
    const weight = bodyweight ? null : (row.weight ?? hints[i].weight)
    const reps = row.reps ?? hints[i].reps
    // Nothing to fall back on: send the cursor to what is missing.
    if (!bodyweight && weight === null) return weightRefs.current[i]?.focus()
    if (reps === null) return repsRefs.current[i]?.focus()
    patch(i, { weight, reps, done: true })
  }

  const [renaming, setRenaming] = useState(false)
  const renamingRef = useRef(false)

  return (
    <section className="exercise" aria-label={exercise.name}>
      <div className="exercise-head">
        {renaming ? (
          <input
            className="exercise-rename"
            aria-label="Exercise name"
            defaultValue={exercise.name}
            autoFocus
            autoCapitalize="words"
            enterKeyHint="done"
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
              if (event.key === 'Escape') setRenaming(false)
            }}
            onBlur={(event) => {
              const name = event.currentTarget.value.trim()
              // A name another exercise on this day already has would make two
              // of one exercise, so the old name stays.
              const taken = useStore
                .getState()
                .exercises.some(
                  (e) =>
                    e.id !== exercise.id &&
                    e.split === exercise.split &&
                    programOf(e) === programOf(exercise) &&
                    exerciseKey(e.name) === exerciseKey(name),
                )
              if (name && !taken) updateExercise(exercise.id, { name })
              if (name && taken && exerciseKey(name) !== exerciseKey(exercise.name)) {
                toast('That name is taken', {
                  id: 'rename',
                  description: 'Another exercise on this day, maybe a removed one, already uses it.',
                })
              }
              setRenaming(false)
            }}
          />
        ) : (
          <h3 className="exercise-name">{exercise.name}</h3>
        )}
        <Menu.Root>
          <Menu.Trigger className="round-btn exercise-more" data-variant="ghost" aria-label={`Options for ${exercise.name}`}>
            <MoreHorizontal size={20} />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner className="menu-positioner" side="bottom" align="end" sideOffset={4}>
              <Menu.Popup
                className="menu"
                // Renaming moves focus to the name field instead of back to the button.
                finalFocus={() => !renamingRef.current}
              >
                <Menu.Item className="menu-item" onClick={() => setEditingTarget(true)}>
                  Edit target
                </Menu.Item>
                <Menu.Item
                  className="menu-item"
                  onClick={() => {
                    renamingRef.current = true
                    setRenaming(true)
                    setTimeout(() => (renamingRef.current = false), 500)
                  }}
                >
                  Rename
                </Menu.Item>
                <Menu.CheckboxItem
                  className="menu-item"
                  checked={bodyweight}
                  onCheckedChange={(checked) => updateExercise(exercise.id, { bodyweight: checked })}
                >
                  Bodyweight
                  <Menu.CheckboxItemIndicator className="menu-check">
                    <Check size={16} strokeWidth={2.5} />
                  </Menu.CheckboxItemIndicator>
                </Menu.CheckboxItem>
                <Menu.Item className="menu-item" disabled={isFirst} onClick={() => moveExercise(exercise.id, -1)}>
                  Move up
                </Menu.Item>
                <Menu.Item className="menu-item" disabled={isLast} onClick={() => moveExercise(exercise.id, 1)}>
                  Move down
                </Menu.Item>
                <Menu.Separator className="menu-separator" />
                <Menu.Item className="menu-item" data-danger onClick={onRemove}>
                  Remove from {dayName(exercise.split, programOf(exercise)).toLowerCase()}
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>

      {/* Keyed by its text so a new prompt arrives with its entrance. */}
      {exercise.note && <p className="exercise-note">{exercise.note}</p>}
      <p key={readout.text} className="exercise-readout" data-tone={readout.up ? 'up' : undefined}>
        {readout.up && <ArrowUp size={15} strokeWidth={2.75} aria-hidden="true" />}
        {readout.text}
      </p>

      {editingTarget && (
        <div className="target-editor">
          <div className="lift-field">
            <span>Sets</span>
            <Stepper
              label="Target sets"
              value={targets.sets}
              onChange={(v) => v && updateExercise(exercise.id, { targetSets: v })}
              min={1}
              max={10}
            />
          </div>
          {bodyweight ? (
            <div className="lift-field">
              <span>Starting rep target</span>
              <Stepper
                label="Starting rep target"
                value={targets.repMax}
                onChange={(v) => v && updateExercise(exercise.id, { repMax: v })}
                min={1}
                max={100}
              />
            </div>
          ) : (
            <>
              <div className="lift-field">
                <span>Reps from</span>
                <Stepper
                  label="Lowest reps in range"
                  value={targets.repMin}
                  onChange={(v) =>
                    v && updateExercise(exercise.id, { repMin: v, repMax: Math.max(v, targets.repMax) })
                  }
                  min={1}
                  max={50}
                />
              </div>
              <div className="lift-field">
                <span>Reps up to</span>
                <Stepper
                  label="Highest reps in range"
                  value={targets.repMax}
                  onChange={(v) =>
                    v && updateExercise(exercise.id, { repMax: v, repMin: Math.min(v, targets.repMin) })
                  }
                  min={1}
                  max={50}
                />
              </div>
              <div className="lift-field">
                <span>Go up by</span>
                <Stepper
                  label="Weight increase"
                  value={targets.increment}
                  onChange={(v) => v && updateExercise(exercise.id, { increment: v })}
                  min={2.5}
                  max={50}
                  step={2.5}
                  unit="lb"
                />
              </div>
            </>
          )}
          <button className="quiet-btn target-done" onClick={() => setEditingTarget(false)}>
            Done
          </button>
        </div>
      )}

      <div className="set-table" data-bodyweight={bodyweight || undefined} role="table" aria-label={`${exercise.name} sets`}>
        <div className="set-row set-header" role="row">
          <span role="columnheader">Set</span>
          <span role="columnheader">Previous</span>
          {!bodyweight && <span role="columnheader">lb</span>}
          <span role="columnheader">{exercise.measure === 'seconds' ? 'Sec' : 'Reps'}</span>
          <span role="columnheader">
            <span className="sr-only">Done</span>
          </span>
        </div>
        {rows.map((row, i) => (
          <div key={i} className="set-row" role="row" data-done={row.done || undefined}>
            <span className="set-number" role="cell">
              {i + 1}
            </span>
            <span className="set-previous" role="cell">
              {previousSets[i] ? describeSet(previousSets[i], bodyweight, exercise.measure) : '—'}
            </span>
            {!bodyweight && (
              <span role="cell">
                <NumberInput
                  className="set-input"
                  label={`Set ${i + 1} weight in pounds`}
                  decimal
                  value={row.weight}
                  placeholder={hints[i].weight}
                  inputRef={(el) => {
                    weightRefs.current[i] = el
                  }}
                  onCommit={(weight) => patch(i, { weight })}
                />
              </span>
            )}
            <span role="cell">
              <NumberInput
                className="set-input"
                label={`Set ${i + 1} ${exercise.measure === 'seconds' ? 'seconds' : 'reps'}`}
                value={row.reps}
                placeholder={hints[i].reps}
                inputRef={(el) => {
                  repsRefs.current[i] = el
                }}
                onCommit={(reps) => patch(i, { reps })}
              />
            </span>
            <span role="cell">
              <button
                className="set-check"
                aria-pressed={row.done}
                aria-label={`Set ${i + 1} done`}
                onClick={() => toggle(i)}
              >
                <Check size={18} strokeWidth={2.75} />
              </button>
            </span>
          </div>
        ))}
      </div>

      <div className="set-actions">
        <button
          className="set-action"
          onClick={() => save([...rows, { weight: null, reps: null, done: false }])}
        >
          <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
          Add set
        </button>
        {rows.length > 1 && (
          <button className="set-action" data-quiet onClick={() => save(rows.slice(0, -1))}>
            Remove set {rows.length}
          </button>
        )}
      </div>
    </section>
  )
}

/** The one line under an exercise name: what to aim for, or that you earned a step up. */
function readoutFor(
  bodyweight: boolean,
  targets: Targets,
  plan: Plan,
  today: Assessment,
  target: string,
  /** " sec" for timed exercises, so targets read "2 × 40 sec". */
  unit: string,
): { text: string; up: boolean } {
  if (today.earned) {
    return bodyweight
      ? { text: `Target hit. Next time ${targets.sets} × ${today.next}${unit}`, up: true }
      : { text: `Time to go up. Next time ${today.next} lb`, up: true }
  }
  if (today.tookStep) {
    return {
      text: `Up to ${plan.weight} lb. Work toward ${targets.sets} × ${targets.repMax}${unit}`,
      up: false,
    }
  }
  if (plan.goUp) {
    return bodyweight
      ? { text: `New target today: ${targets.sets} × ${plan.repTarget}${unit}`, up: true }
      : { text: `Go up to ${plan.weight} lb today`, up: true }
  }
  if (plan.last) {
    const count = Math.min(plan.last.count, targets.sets)
    const at = bodyweight ? '' : ` at ${plan.last.weight} lb`
    return {
      text: `Target ${target}. Last time ${count} of ${targets.sets} sets hit ${plan.last.repTarget}${unit}${at}`,
      up: false,
    }
  }
  return { text: `Target ${target}`, up: false }
}
