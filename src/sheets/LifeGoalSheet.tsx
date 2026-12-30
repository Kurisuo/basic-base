import { useState } from 'react'
import type { FormEvent } from 'react'
import { toast } from 'sonner'
import { HoldButton } from '../components/HoldButton'
import { Sheet } from '../components/Sheet'
import { addDays, format } from '../data/dates'
import type { Day } from '../data/dates'
import { currentValue, defaultDeadline, formatValue } from '../data/lifeGoals'
import { useStore } from '../data/store'
import type { LifeGoal } from '../data/types'
import './LifeGoalSheet.css'

interface LifeGoalSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The goal to update, or null to make a new one. */
  goalId: string | null
  /** Changes each time the sheet opens, so its fields start fresh. */
  session: number
  today: Day
}

const UNITS = ['$', 'lb']

/** Typed text to a number, or null when it isn't one yet. */
function parse(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, '')
  if (cleaned === '' || cleaned === '.' || cleaned === '-') return null
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : null
}

export function LifeGoalSheet({ open, onOpenChange, goalId, session, today }: LifeGoalSheetProps) {
  const found = useStore((state) => state.lifeGoals.find((g) => g.id === goalId) ?? null)
  // Keeps showing a goal deleted from this sheet while the sheet slides away.
  const [kept, setKept] = useState(found)
  if (found && found !== kept) setKept(found)
  const goal = goalId === null ? null : (found ?? kept)

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={goal ? goal.name : 'New goal'}
      description={goal ? `Target ${formatValue(goal.target, goal.unit)} by ${format.shortDateYear(goal.deadline)}` : 'A number to reach by a date'}
    >
      {goal ? (
        <ExistingGoal key={session} goal={goal} today={today} close={() => onOpenChange(false)} />
      ) : (
        <GoalFields key={session} today={today} onDone={() => onOpenChange(false)} />
      )}
    </Sheet>
  )
}

function ExistingGoal({ goal, today, close }: { goal: LifeGoal; today: Day; close: () => void }) {
  const record = useStore((state) => state.recordGoal)
  const removeGoal = useStore((state) => state.removeLifeGoal)
  const [text, setText] = useState('')
  const value = parse(text)
  const recent = [...goal.updates].reverse().slice(0, 3)

  const save = (event: FormEvent) => {
    event.preventDefault()
    if (value === null) return
    record(goal.id, value, today)
    toast(`${goal.name}: ${formatValue(value, goal.unit)}`, { id: 'goal' })
    close()
  }

  return (
    <>
      <form className="goal-update" onSubmit={save}>
        <label className="field">
          <span className="field-label">Where it stands today</span>
          <input
            className="field-input goal-update-input"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            placeholder={formatValue(currentValue(goal), goal.unit)}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button type="submit" className="primary-btn" disabled={value === null}>
          Save update
        </button>
      </form>

      {recent.length > 0 && (
        <ul className="goal-history" aria-label="Recent updates">
          {recent.map((u) => (
            <li key={u.at} className="goal-history-row">
              <span>{format.shortDate(u.day)}</span>
              <span>{formatValue(u.value, goal.unit)}</span>
            </li>
          ))}
        </ul>
      )}

      <details className="goal-details">
        <summary className="goal-details-summary">Edit goal</summary>
        <GoalFields today={today} goal={goal} onDone={close} />
      </details>

      <div className="goal-delete">
        <HoldButton
          onConfirm={() => {
            removeGoal(goal.id)
            close()
            toast('Goal deleted', { id: 'goal' })
          }}
        >
          Hold to delete goal
        </HoldButton>
      </div>
    </>
  )
}

interface GoalFieldsProps {
  today: Day
  /** Editing this goal; without one the fields make a new goal. */
  goal?: LifeGoal
  onDone: () => void
}

function GoalFields({ today, goal, onDone }: GoalFieldsProps) {
  const addGoal = useStore((state) => state.addLifeGoal)
  const updateGoal = useStore((state) => state.updateLifeGoal)
  const [name, setName] = useState(goal?.name ?? '')
  // The chip and the "Other" text are kept apart: typing "lbs" passes through
  // "lb" and must not land on the lb chip and lose the rest.
  const [chip, setChip] = useState(UNITS.includes(goal?.unit ?? '$') ? (goal?.unit ?? '$') : '$')
  const [custom, setCustom] = useState(goal && !UNITS.includes(goal.unit) ? goal.unit : '')
  const unit = custom.trim() || chip
  const [start, setStart] = useState(goal ? String(goal.start) : '')
  const [target, setTarget] = useState(goal ? String(goal.target) : '')
  const [deadline, setDeadline] = useState(goal?.deadline ?? defaultDeadline(today))

  const firstDeadline = addDays(goal?.startDay ?? today, 1)
  const deadlineTooSoon = deadline < firstDeadline
  const startValue = parse(start)
  const targetValue = parse(target)
  const valid =
    name.trim() !== '' &&
    startValue !== null &&
    targetValue !== null &&
    startValue !== targetValue &&
    !deadlineTooSoon

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!valid) return
    const fields = { name: name.trim(), unit: unit.trim(), start: startValue, target: targetValue, deadline }
    if (goal) {
      updateGoal(goal.id, fields)
      toast('Goal updated', { id: 'goal' })
    } else {
      addGoal({ ...fields, startDay: today })
      toast('Goal added', { id: 'goal' })
    }
    onDone()
  }

  return (
    <form className="goal-fields" onSubmit={submit}>
      <label className="field">
        <span className="field-label">Goal</span>
        <input
          className="field-input"
          placeholder="Save money, Reach 175 lb…"
          enterKeyHint="next"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>

      <div className="field">
        <span className="field-label" id="unit-label">
          Unit
        </span>
        <div className="unit-row">
          {UNITS.map((u) => (
            <button
              key={u}
              type="button"
              className="unit-chip"
              aria-pressed={!custom.trim() && chip === u}
              onClick={() => {
                setChip(u)
                setCustom('')
              }}
            >
              {u}
            </button>
          ))}
          <input
            className="field-input unit-input"
            aria-labelledby="unit-label"
            placeholder="Other, like books"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
        </div>
      </div>

      <div className="field-pair">
        <label className="field">
          <span className="field-label">{goal ? 'Started at' : 'Starting at'}</span>
          <input
            className="field-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder={unit === '$' ? '0' : '189'}
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Target</span>
          <input
            className="field-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder={unit === '$' ? '10,000' : '175'}
            value={target}
            onChange={(e) => setTarget(e.target.value)}
          />
        </label>
      </div>

      <label className="field">
        <span className="field-label">Deadline</span>
        <input
          className="field-input"
          type="date"
          min={firstDeadline}
          value={deadline}
          onChange={(e) => e.target.value && setDeadline(e.target.value)}
        />
        {/* iOS's date wheel ignores min, so say why the button won't go. */}
        {deadlineTooSoon && (
          <span className="caption field-hint">
            Pick a date after {format.shortDateYear(goal?.startDay ?? today)}
          </span>
        )}
      </label>

      <button type="submit" className="primary-btn" disabled={!valid}>
        {goal ? 'Save changes' : 'Add goal'}
      </button>
    </form>
  )
}
