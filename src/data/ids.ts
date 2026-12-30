// crypto.randomUUID needs a secure context, which a phone on http://<lan-ip> is not.
export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

/** Names that differ only in case or spacing are the same exercise. */
export function exerciseKey(name: string): string {
  return cleanName(name).toLowerCase()
}
