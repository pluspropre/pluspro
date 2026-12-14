import { z } from 'zod'

const acquisitionSources = {
  google_ads: 'Google Ads',
  google_maps: 'Google Maps / Fiche Google',
  google_organic: 'Google naturel',
  solocal: 'Solocal / PagesJaunes',
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  email: 'Prospection par e-mail',
} as const

const acquisitionCampaigns = {
  fin_de_bail_strasbourg: { source: 'google_ads', label: 'Fin de bail' },
  bureaux_strasbourg: { source: 'google_ads', label: 'Bureaux' },
  cabinets_medicaux_strasbourg: { source: 'google_ads', label: 'Cabinets médicaux' },
  fiche_etablissement: { source: 'google_maps', label: 'Fiche Google' },
  pagesjaunes: { source: 'solocal', label: 'PagesJaunes' },
  facebook_publications: { source: 'facebook', label: 'Publications Facebook' },
  instagram_publications: { source: 'instagram', label: 'Publications Instagram' },
  linkedin_publications: { source: 'linkedin', label: 'Publications LinkedIn' },
  apollo_cabinets_medicaux: { source: 'email', label: 'Apollo · Cabinets médicaux' },
  apollo_bureaux: { source: 'email', label: 'Apollo · Bureaux' },
  apollo_apres_travaux: { source: 'email', label: 'Apollo · Après travaux' },
} as const

const sourceSchema = z.enum(
  Object.keys(acquisitionSources) as [keyof typeof acquisitionSources, ...(keyof typeof acquisitionSources)[]],
)

const campaignSchema = z.enum(
  Object.keys(acquisitionCampaigns) as [keyof typeof acquisitionCampaigns, ...(keyof typeof acquisitionCampaigns)[]],
)
const detectedSchema = z
  .object({ source: sourceSchema, campaign: campaignSchema.optional() })
  .refine(({ source, campaign }) => !campaign || acquisitionCampaigns[campaign].source === source)

export type DetectedAcquisition = z.infer<typeof detectedSchema>

const markedSources: Record<string, DetectedAcquisition['source']> = {
  'google:cpc': 'google_ads',
  'google:organic': 'google_organic',
  'google_maps:organic': 'google_maps',
  'solocal:referral': 'solocal',
  'facebook:social': 'facebook',
  'instagram:social': 'instagram',
  'linkedin:social': 'linkedin',
  'apollo:email': 'email',
}

const googleClickKeys = ['gclid', 'gbraid', 'wbraid']
const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign']

function hasCampaignSignal(params: URLSearchParams) {
  return [...utmKeys, ...googleClickKeys].some((key) => params.has(key))
}

export function googleClickParams(params: URLSearchParams) {
  return googleClickKeys.flatMap((key) => {
    const value = params.get(key)
    return value && /^[A-Za-z0-9_-]{10,256}$/.test(value) && !/^test(?:er|[_-])/i.test(value)
      ? ([[key, value]] as [string, string][])
      : []
  })
}

export function acquisitionMarkers(params: URLSearchParams) {
  if (utmKeys.some((key) => new Set(params.getAll(key).map((value) => value.trim().toLowerCase())).size > 1)) return null
  const source = params.get('utm_source')?.trim().toLowerCase()
  const medium = params.get('utm_medium')?.trim().toLowerCase()
  const parsedCampaign = campaignSchema.safeParse(params.get('utm_campaign')?.trim().toLowerCase())
  const campaign = parsedCampaign.success ? parsedCampaign.data : undefined
  const channel = markedSources[`${source}:${medium}`]
  if (!channel || !Object.hasOwn(markedSources, `${source}:${medium}`)) return null
  if (campaign && acquisitionCampaigns[campaign].source !== channel) return null
  return { source, medium, channel, campaign }
}

function externalReferrer(url: URL, referrer: string) {
  try {
    const from = new URL(referrer)
    if (['http:', 'https:'].includes(from.protocol) && from.hostname !== url.hostname) return from
  } catch {
    /* A referrer is optional. */
  }
  return null
}

export function detectAcquisition(url: URL, referrer: string): DetectedAcquisition | null {
  const params = url.searchParams
  const marker = acquisitionMarkers(params)
  const hasGoogleClick = googleClickParams(params).length > 0
  if (marker) {
    if (hasGoogleClick && marker.channel !== 'google_ads') return null
    return marker.campaign ? { source: marker.channel, campaign: marker.campaign } : { source: marker.channel }
  }
  if (hasGoogleClick && !utmKeys.some((key) => params.has(key))) return { source: 'google_ads' }
  if (hasCampaignSignal(params)) return null

  const from = externalReferrer(url, referrer)
  if (!from) return null
  const host = from.hostname
  if (host === 'maps.google.com' || host === 'maps.google.fr' || host === 'maps.app.goo.gl') {
    return { source: 'google_maps' }
  }
  if (/^(?:www\.)?google\.(?:com|fr|de|be|ch)$/.test(host) && /^\/maps(?:\/|$)/.test(from.pathname)) {
    return { source: 'google_maps' }
  }
  if (
    host === 'pagesjaunes.fr' ||
    host.endsWith('.pagesjaunes.fr') ||
    host === 'solocal.com' ||
    host.endsWith('.solocal.com')
  ) {
    return { source: 'solocal' }
  }
  for (const social of ['facebook', 'instagram', 'linkedin'] as const) {
    if (host === `${social}.com` || host.endsWith(`.${social}.com`)) return { source: social }
  }
  return null
}

export function validatedAcquisition(input: unknown): DetectedAcquisition | null {
  const detected = detectedSchema.safeParse(input)
  return detected.success ? detected.data : null
}

export function acquisitionRows(acquisition: DetectedAcquisition | null): [string, string][] {
  if (!acquisition) return [['Attribution', 'Source inconnue']]
  const rows: [string, string][] = [['Source détectée', acquisitionSources[acquisition.source]]]
  if (acquisition.campaign) {
    rows.push(['Campagne détectée', acquisitionCampaigns[acquisition.campaign].label])
  }
  return rows
}

export const ACQUISITION_STORAGE_KEY = 'pp-acquisition'
const MAX_AGE = 2 * 60 * 60 * 1000
let touch: { data: DetectedAcquisition; capturedAt: number } | null = null
let checkedDocumentReferrer = false

function clearAcquisition() {
  touch = null
  try {
    sessionStorage.removeItem(ACQUISITION_STORAGE_KEY)
  } catch {
    /* Storage can be blocked. */
  }
}

/** Called after hydration, a choice change or a public route transition. */
export function updateAcquisition(allowed: boolean) {
  if (!allowed) {
    clearAcquisition()
    return
  }
  if (!touch) {
    try {
      const stored = JSON.parse(sessionStorage.getItem(ACQUISITION_STORAGE_KEY) ?? 'null')
      const data = detectedSchema.safeParse(stored?.data)
      if (data.success && typeof stored.capturedAt === 'number')
        touch = { data: data.data, capturedAt: stored.capturedAt }
    } catch {
      /* A missing or unreadable record is equivalent to no saved source. */
    }
  }
  getAcquisition(true)
  const url = new URL(window.location.href)
  const referrer = checkedDocumentReferrer ? '' : document.referrer
  checkedDocumentReferrer = true
  const detected = detectAcquisition(url, referrer)
  if (!detected && (hasCampaignSignal(url.searchParams) || externalReferrer(url, referrer))) {
    clearAcquisition()
  }
  if (detected && (detected.source !== touch?.data.source || detected.campaign !== touch?.data.campaign)) {
    touch = { data: detected, capturedAt: Date.now() }
    try {
      sessionStorage.setItem(ACQUISITION_STORAGE_KEY, JSON.stringify(touch))
    } catch {
      /* Layout memory is sufficient for client navigation. */
    }
  }
}

export function getAcquisition(allowed: boolean): DetectedAcquisition | null {
  if (!allowed) return null
  if (touch && (touch.capturedAt > Date.now() || Date.now() - touch.capturedAt > MAX_AGE)) {
    clearAcquisition()
  }
  return touch?.data ?? null
}
