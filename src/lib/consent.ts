export const CONSENT_COOKIE = 'pp_consent'
export const CONSENT_VERSION = 4
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 182 // ≈ 6 months

export type ConsentChoices = { external: boolean; marketing: boolean; analytics: boolean; attribution: boolean }
export type ConsentState = ConsentChoices & { v: number; ts: number }
export const noConsent: ConsentChoices = { external: false, marketing: false, analytics: false, attribution: false }

export function parseConsent(raw: string | undefined | null): ConsentState | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<ConsentState>
    if (parsed.v !== CONSENT_VERSION || typeof parsed.ts !== 'number') return null
    const age = Date.now() - parsed.ts
    if (age < 0 || age > CONSENT_MAX_AGE * 1000) return null
    return {
      v: parsed.v,
      ts: parsed.ts,
      external: parsed.external === true,
      marketing: parsed.marketing === true,
      analytics: parsed.analytics === true,
      attribution: parsed.attribution === true,
    }
  } catch {
    return null
  }
}

export function serializeConsent(consent: ConsentState): string {
  return encodeURIComponent(JSON.stringify(consent))
}
