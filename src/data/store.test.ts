import { beforeEach, describe, expect, it } from 'vitest'

// The store persists to localStorage; give it an in-memory one.
const memory = new Map<string, string>()
globalThis.localStorage = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: () => null,
  length: 0,
} as Storage

const { useStore } = await import('./store')

describe('undo for skincare steps and to-dos', () => {
  beforeEach(() => memory.clear())

  it('puts a removed skincare step back where it was', () => {
    const before = useStore.getState().skinSteps
    const step = before[1]
    useStore.getState().removeSkinStep(step.id)
    expect(useStore.getState().skinSteps.map((s) => s.id)).not.toContain(step.id)
    useStore.getState().restoreSkinStep(step, 1)
    expect(useStore.getState().skinSteps.map((s) => s.id)).toEqual(before.map((s) => s.id))
  })

  it('hands back cleared to-dos so they can be restored in order', () => {
    const { addTodo, toggleTodo, clearDoneTodos, restoreTodos } = useStore.getState()
    addTodo('one')
    addTodo('two')
    addTodo('three')
    const [first, , third] = useStore.getState().todos
    toggleTodo(first.id)
    toggleTodo(third.id)
    const cleared = clearDoneTodos()
    expect(cleared.map((c) => c.todo.text)).toEqual(['one', 'three'])
    expect(useStore.getState().todos.map((t) => t.text)).toEqual(['two'])
    restoreTodos(cleared)
    expect(useStore.getState().todos.map((t) => t.text)).toEqual(['one', 'two', 'three'])
  })
})
