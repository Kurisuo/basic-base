import { useState } from 'react'
import type { Ref } from 'react'

interface NumberInputProps {
  value: number | null
  placeholder: number | null
  onCommit: (value: number | null) => void
  label: string
  /** Allows a decimal point, for weights like 2.5. */
  decimal?: boolean
  inputRef?: Ref<HTMLInputElement>
  className?: string
}

// A typed number field. Keeps its own text while focused so "2." can become
// "2.5", and commits every valid keystroke. Empty means "use the placeholder".
export function NumberInput({
  value,
  placeholder,
  onCommit,
  label,
  decimal = false,
  inputRef,
  className,
}: NumberInputProps) {
  const [text, setText] = useState('')
  const [focused, setFocused] = useState(false)
  const pattern = decimal ? /^\d{0,4}(\.\d{0,2})?$/ : /^\d{0,4}$/

  return (
    <input
      ref={inputRef}
      className={className}
      aria-label={label}
      inputMode={decimal ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      autoComplete="off"
      value={focused ? text : (value ?? '').toString()}
      placeholder={placeholder === null ? '' : String(placeholder)}
      onFocus={(event) => {
        setText((value ?? '').toString())
        setFocused(true)
        // Select the old value so typing replaces it.
        const input = event.currentTarget
        requestAnimationFrame(() => input.select())
      }}
      onChange={(event) => {
        const next = event.target.value
        if (!pattern.test(next)) return
        setText(next)
        const parsed = next === '' || next === '.' ? null : Number(next)
        onCommit(parsed)
      }}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
    />
  )
}
