import { z } from 'zod'

export const acquisitionSources = {
  google_ads: 'Google Ads',
  google_maps: 'Google Maps / Fiche Google',
  google_organic: 'Google naturel',
  solocal: 'Solocal / PagesJaunes',
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  email: 'Prospection par e-mail',
  other: 'Autre',
} as const

export const acquisitionCampaigns = {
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

export const sourceSchema = z.enum(
  Object.keys(acquisitionSources) as [keyof typeof acquisitionSources, ...(keyof typeof acquisitionSources)[]],
)

const campaignSchema = z.enum(
  Object.keys(acquisitionCampaigns) as [keyof typeof acquisitionCampaigns, ...(keyof typeof acquisitionCampaigns)[]],
)
const detectedSchema = z
  .object({ source: sourceSchema.exclude(['other']), campaign: campaignSchema.optional() })
  .refine(({ source, campaign }) => !campaign || acquisitionCampaigns[campaign].source === source)

export type DetectedAcquisition = z.infer<typeof detectedSchema>
export type Acquisition = { detected?: DetectedAcquisition; declared?: z.infer<typeof sourceSchema> }

const markedSources: Record<string, DetectedAcquisition['source']> = {
  'google:cpc': 'google_ads',
  'google_maps:organic': 'google_maps',
  'solocal:referral': 'solocal',
  'facebook:social': 'facebook',
  'instagram:social': 'instagram',
  'linkedin:social': 'linkedin',
  'apollo:email': 'email',
}

export function googleClickParams(params: URLSearchParams) {
  return ['gclid', 'gbraid', 'wbraid'].flatMap((key) => {
    const value = params.get(key)
    return value && /^[A-Za-z0-9_-]{10,256}$/.test(value) && !/^test(?:er|[_-])/i.test(value)
      ? ([[key, value]] as [string, string][])
      : []
  })
}

export function acquisitionMarkers(params: URLSearchParams) {
  const source = params.get('utm_source')?.trim().toLowerCase()
  const medium = params.get('utm_medium')?.trim().toLowerCase()
  const parsedCampaign = campaignSchema.safeParse(params.get('utm_campaign')?.trim().toLowerCase())
  const campaign = parsedCampaign.success ? parsedCampaign.data : undefined
  const channel = markedSources[`${source}:${medium}`]
  if (!channel || !Object.hasOwn(markedSources, `${source}:${medium}`)) return null
  return {
    source,
    medium,
    channel,
    campaign: campaign && acquisitionCampaigns[campaign].source === channel ? campaign : undefined,
  }
}

export function detectAcquisition(url: URL, referrer: string): DetectedAcquisition | null {
  const marker = acquisitionMarkers(url.searchParams)
  if (googleClickParams(url.searchParams).length) {
    return marker?.channel === 'google_ads' && marker.campaign
      ? { source: 'google_ads', campaign: marker.campaign }
      : { source: 'google_ads' }
  }
  if (marker)
    return marker.campaign ? { source: marker.channel, campaign: marker.campaign } : { source: marker.channel }

  let from: URL
  try {
    from = new URL(referrer)
  } catch {
    return null
  }
  if (!['http:', 'https:'].includes(from.protocol) || from.hostname === url.hostname) return null
  const host = from.hostname
  if (host === 'maps.google.com' || host === 'maps.google.fr' || host === 'maps.app.goo.gl') {
    return { source: 'google_maps' }
  }
  if (/^(?:www\.)?google\.(?:com|fr|de|be|ch)$/.test(host)) {
    if (/^\/maps(?:\/|$)/.test(from.pathname)) return { source: 'google_maps' }
    if (!url.searchParams.has('utm_medium') && (from.pathname === '/' || from.pathname === '/search')) {
      return { source: 'google_organic' }
    }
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

export function validatedAcquisition(input: Record<string, unknown>, allowDetection: boolean): Acquisition {
  const detected = allowDetection ? detectedSchema.safeParse(input.detectedAcquisition) : undefined
  const declared = sourceSchema.safeParse(input.declaredAcquisition)
  return {
    ...(detected?.success ? { detected: detected.data } : {}),
    ...(declared.success ? { declared: declared.data } : {}),
  }
}

export function acquisitionRows(acquisition: Acquisition): [string, string][] {
  const rows: [string, string][] = []
  if (acquisition.detected) {
    rows.push(['Source détectée', acquisitionSources[acquisition.detected.source]])
    if (acquisition.detected.campaign) {
      rows.push(['Campagne détectée', acquisitionCampaigns[acquisition.detected.campaign].label])
    }
  }
  if (acquisition.declared) rows.push(['Source déclarée', acquisitionSources[acquisition.declared]])
  return rows.length ? rows : [['Source d’acquisition', 'Inconnue']]
}

export const ACQUISITION_STORAGE_KEY = 'pp-acquisition'
const MAX_AGE = 2 * 60 * 60 * 1000
let touch: { data: DetectedAcquisition; capturedAt: number } | null = null

/** Called after hydration, a choice change or a public route transition. */
export function updateAcquisition(allowed: boolean) {
  if (!allowed) {
    touch = null
    try {
      sessionStorage.removeItem(ACQUISITION_STORAGE_KEY)
    } catch {
      /* Storage can be blocked. */
    }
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
  const detected = detectAcquisition(new URL(window.location.href), touch ? '' : document.referrer)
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
    updateAcquisition(false)
  }
  return touch?.data ?? null
}
