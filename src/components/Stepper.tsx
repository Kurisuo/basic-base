import { NumberField } from '@base-ui/react/number-field'
import { Minus, Plus } from 'lucide-react'
import './Stepper.css'

interface StepperProps {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  min: number
  max: number
  step?: number
  size?: 'large' | 'compact'
  unit?: string
}

// Minus, number, plus. Hold a button to repeat; tap the number to type it.
export function Stepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  size = 'compact',
  unit,
}: StepperProps) {
  const iconSize = size === 'large' ? 24 : 18

  return (
    <NumberField.Root value={value} onValueChange={onChange} min={min} max={max} step={step}>
      <NumberField.Group
        className="stepper"
        data-size={size}
        data-decimal={!Number.isInteger(step) || undefined}
      >
        <NumberField.Decrement className="round-btn stepper-btn" aria-label={`Decrease ${label}`}>
          <Minus size={iconSize} strokeWidth={2.25} />
        </NumberField.Decrement>
        <span className="stepper-value">
          <NumberField.Input
            className="stepper-input"
            aria-label={label}
            inputMode={Number.isInteger(step) ? 'numeric' : 'decimal'}
            enterKeyHint="done"
          />
          {unit && <span className="stepper-unit">{unit}</span>}
        </span>
        <NumberField.Increment className="round-btn stepper-btn" aria-label={`Increase ${label}`}>
          <Plus size={iconSize} strokeWidth={2.25} />
        </NumberField.Increment>
      </NumberField.Group>
    </NumberField.Root>
  )
}
