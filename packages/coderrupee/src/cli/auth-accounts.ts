export function parseAuthAnswers(input?: string | readonly string[]): Record<string, string> {
  if (input === undefined) return {}
  const values = typeof input === "string" ? [input] : input
  const answers: Record<string, string> = {}
  for (const item of values) {
    const index = item.indexOf("=")
    if (index <= 0) throw new Error(`Invalid --answer "${item}". Expected key=value.`)
    answers[item.slice(0, index)] = item.slice(index + 1)
  }
  return answers
}

export function matchCredential<T extends { id: string; label: string }>(
  items: readonly T[],
  selector: string,
): T | undefined {
  const value = selector.trim()
  if (!value) return undefined
  return (
    items.find((item) => String(item.id) === value) ??
    items.find((item) => item.label === value) ??
    items.find((item) => item.label.toLowerCase() === value.toLowerCase())
  )
}

export function credentialLabel(credential: { id: string; label: string; active?: boolean }) {
  return `${credential.label}${credential.active ? " (active)" : ""} [${String(credential.id)}]`
}
