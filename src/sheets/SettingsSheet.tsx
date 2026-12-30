import { Toggle } from '@base-ui/react/toggle'
import { ToggleGroup } from '@base-ui/react/toggle-group'
import { toast } from 'sonner'
import { HoldButton } from '../components/HoldButton'
import { Sheet } from '../components/Sheet'
import { Stepper } from '../components/Stepper'
import { addDays, format, weekOf } from '../data/dates'
import { exportData } from '../data/export'
import type { Day } from '../data/dates'
import { sampleData } from '../data/sample'
import { SHAMPOO_PAIRS } from '../data/shampoo'
import { useStore } from '../data/store'
import './SettingsSheet.css'

const WATER_STEPS = [4, 8, 16]

// Short weekday names from any Monday, e.g. "Mon".
const weekday = (index: number, today: Day) =>
  format.weekdayShort(addDays(weekOf(today)[0], index))

interface SettingsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  today: Day
}

// Settings apply as you change them; there is nothing to save.
export function SettingsSheet({ open, onOpenChange, today }: SettingsSheetProps) {
  const goals = useStore((state) => state.goals)
  const setGoals = useStore((state) => state.setGoals)
  const replaceAll = useStore((state) => state.replaceAll)
  const erase = useStore((state) => state.erase)

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Settings"
      description="What a good day and week look like"
    >
      <ul className="goals">
        <li className="goal-row">
          <span>Water per day</span>
          <Stepper
            label="Water per day"
            value={goals.water}
            onChange={(value) => value && setGoals({ water: value })}
            min={8}
            max={256}
            step={8}
            unit="oz"
          />
        </li>
        <li className="goal-row">
          <span>Each tap adds</span>
          <ToggleGroup
            className="segmented"
            aria-label="Ounces added by each tap"
            value={[String(goals.waterStep)]}
            onValueChange={([value]) => value && setGoals({ waterStep: Number(value) })}
          >
            {WATER_STEPS.map((step) => (
              <Toggle key={step} className="segmented-item" value={String(step)}>
                {step} oz
              </Toggle>
            ))}
          </ToggleGroup>
        </li>
        <li className="goal-row">
          <span>Meals per day</span>
          <Stepper
            label="Meals per day"
            value={goals.meals}
            onChange={(value) => value && setGoals({ meals: value })}
            min={1}
            max={8}
          />
        </li>
        <li className="goal-row">
          <span>Workouts per week</span>
          <Stepper
            label="Workouts per week"
            value={goals.workouts}
            onChange={(value) => value && setGoals({ workouts: value })}
            min={1}
            max={7}
          />
        </li>
        <li className="goal-row" data-stacked>
          <span>Shampoo days</span>
          <ToggleGroup
            className="segmented"
            aria-label="Shampoo days"
            value={[goals.shampooDays.join('-')]}
            onValueChange={([value]) =>
              value && setGoals({ shampooDays: value.split('-').map(Number) })
            }
          >
            {SHAMPOO_PAIRS.map((pair) => (
              <Toggle key={pair.join('-')} className="segmented-item" value={pair.join('-')}>
                {weekday(pair[0], today)} · {weekday(pair[1], today)}
              </Toggle>
            ))}
          </ToggleGroup>
        </li>
      </ul>

      <div className="goals-data">
        {import.meta.env.DEV && (
          <button
            className="quiet-btn"
            onClick={() => {
              replaceAll(sampleData(today))
              onOpenChange(false)
              toast('Sample data loaded', { id: 'data' })
            }}
          >
            Load sample data
          </button>
        )}
        <button
          className="quiet-btn"
          onClick={async () => {
            const result = await exportData()
            if (result !== 'cancelled') toast('Data exported', { id: 'data' })
          }}
        >
          Export data
        </button>
        <HoldButton
          onConfirm={() => {
            erase()
            onOpenChange(false)
            toast('All entries erased', { id: 'data' })
          }}
        >
          Hold to erase all entries
        </HoldButton>
      </div>

      <p className="caption goals-footer">Basic Base keeps everything on this device.</p>
    </Sheet>
  )
}
