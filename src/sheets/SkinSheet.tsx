import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { ChevronDown, ChevronUp, Plus, Undo2, X } from 'lucide-react'
import { useState } from 'react'
import { Sheet } from '../components/Sheet'
import { addDays, format, weekOf } from '../data/dates'
import type { Day } from '../data/dates'
import { useStore } from '../data/store'
import type { SkinStep, SkinTime } from '../data/types'
import './SkinSheet.css'

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6]

interface SkinSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  today: Day
}

// Changes apply as you type, like Settings: there is nothing to save.
export function SkinSheet({ open, onOpenChange, today }: SkinSheetProps) {
  const steps = useStore((state) => state.skinSteps)
  const addStep = useStore((state) => state.addSkinStep)
  const removeStep = useStore((state) => state.removeSkinStep)
  const restoreStep = useStore((state) => state.restoreSkinStep)
  // The last removed step, for undo. A toast's button can't be reached while
  // the sheet is open, so the undo sits in the sheet.
  const [removed, setRemoved] = useState<{ step: SkinStep; index: number } | null>(null)

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Skincare routine"
      description="Steps in the order you do them"
      tall
    >
      {(['am', 'pm'] as SkinTime[]).map((time) => {
        const list = steps.filter((s) => s.time === time)
        return (
          <section key={time} className="routine" aria-label={time === 'am' ? 'Morning' : 'Night'}>
            <h3 className="routine-title">{time === 'am' ? 'Morning' : 'Night'}</h3>
            <ul className="routine-list">
              {list.map((step, i) => (
                <StepEditor
                  key={step.id}
                  step={step}
                  first={i === 0}
                  last={i === list.length - 1}
                  today={today}
                  onRemove={() => {
                    setRemoved({ step, index: steps.indexOf(step) })
                    removeStep(step.id)
                  }}
                />
              ))}
            </ul>
            {removed?.step.time === time && (
              <button
                className="undo-link"
                onClick={() => {
                  restoreStep(removed.step, removed.index)
                  setRemoved(null)
                }}
              >
                <Undo2 size={16} aria-hidden="true" />
                Undo removing {removed.step.name || 'step'}
              </button>
            )}
            <button className="quiet-btn routine-add" onClick={() => addStep(time)}>
              <Plus size={18} strokeWidth={2.25} /> Add {time === 'am' ? 'morning' : 'night'} step
            </button>
          </section>
        )
      })}
    </Sheet>
  )
}

interface StepEditorProps {
  step: SkinStep
  first: boolean
  last: boolean
  today: Day
  onRemove: () => void
}

function StepEditor({ step, first, last, today, onRemove }: StepEditorProps) {
  const update = useStore((state) => state.updateSkinStep)
  const move = useStore((state) => state.moveSkinStep)
  const monday = weekOf(today)[0]
  const everyDay = step.days.length === 0

  return (
    <li className="step-edit">
      <div className="step-edit-top">
        <input
          className="field-input step-name"
          aria-label="Step name"
          placeholder="Step, like Toner"
          value={step.name}
          onChange={(e) => update(step.id, { name: e.target.value })}
        />
        <div className="step-tools">
          <button
            className="round-btn step-tool"
            data-variant="ghost"
            aria-label={`Move ${step.name || 'step'} up`}
            disabled={first}
            onClick={() => move(step.id, -1)}
          >
            <ChevronUp size={18} />
          </button>
          <button
            className="round-btn step-tool"
            data-variant="ghost"
            aria-label={`Move ${step.name || 'step'} down`}
            disabled={last}
            onClick={() => move(step.id, 1)}
          >
            <ChevronDown size={18} />
          </button>
          <button
            className="round-btn step-tool"
            data-variant="ghost"
            aria-label={`Remove ${step.name || 'step'}`}
            onClick={onRemove}
          >
            <X size={18} />
          </button>
        </div>
      </div>
      <input
        className="field-input"
        aria-label="Product"
        placeholder="Product"
        value={step.product}
        onChange={(e) => update(step.id, { product: e.target.value })}
      />
      <input
        className="field-input"
        aria-label="Tip"
        placeholder="Tip (optional)"
        value={step.tip}
        onChange={(e) => update(step.id, { tip: e.target.value })}
      />
      <ToggleGroup
        multiple
        className="segmented step-days"
        aria-label={`Days for ${step.name || 'this step'}`}
        // Every day is stored as no days, but shows as all seven on.
        value={(everyDay ? WEEKDAYS : step.days).map(String)}
        onValueChange={(value) => {
          const days = value.map(Number).sort((a, b) => a - b)
          // Turning the last day off isn't allowed: remove the step instead.
          if (days.length === 0) return
          update(step.id, { days: days.length === 7 ? [] : days })
        }}
      >
        {WEEKDAYS.map((d) => (
          <Toggle
            key={d}
            className="segmented-item step-day"
            value={String(d)}
            aria-label={format.weekday(addDays(monday, d))}
          >
            {format.weekdayLetter(addDays(monday, d))}
          </Toggle>
        ))}
      </ToggleGroup>
    </li>
  )
}
