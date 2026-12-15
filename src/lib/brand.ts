/** Display only. Preserve stored values, links and email addresses. */
export function branded(text: string): string
export function branded(text: string | null): string | null
export function branded(text: string | null) {
  return text?.replace(/https?:\/\/\S+|\S+@\S+|(?:^|[\s(«“"'’–—:])\+propre\b(?:\s+nettoyage\b)*/gi,
    value => value.includes('@') || /^https?:/i.test(value) ? value : value.slice(0, value.indexOf('+')) + '+Propre Nettoyage') ?? null
}
