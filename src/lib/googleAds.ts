import { site } from '@/content/site'
import { acquisitionMarkers, googleClickParams } from '@/lib/acquisition'
import { serviceSlugs } from '@/content/services'
import { type ConsentChoices } from '@/lib/consent'

const GA4_ID = 'G-GX4R80XL7B'
const ADS_ID = 'AW-17091561752'
const LEAD_CONVERSION = 'AW-17091561752/J-gYCIyQxv0bEJiS8tU_'
const PHONE_CONVERSION = 'AW-17091561752/VO-XCPXv_sEdEJiS8tU_'

type Phone = { display: string; e164: string }
let advertisingPhone: Phone = site.phone
const phoneListeners = new Set<() => void>()

export const getDefaultPhone = () => site.phone as Phone
export const getAdvertisingPhone = () => advertisingPhone
export function subscribeAdvertisingPhone(listener: () => void) {
  phoneListeners.add(listener)
  return () => phoneListeners.delete(listener)
}

function updatePhone(phone: Phone) {
  if (advertisingPhone.display === phone.display && advertisingPhone.e164 === phone.e164) return
  advertisingPhone = phone
  phoneListeners.forEach((listener) => listener())
}

type GoogleWindow = Window & {
  dataLayer?: unknown[]
  gtag?: (...args: unknown[]) => void
}

export type MeasurementConfig = { production: boolean; previewAnalyticsId?: string }
let allowed = { marketing: false, analytics: false }
let initialized = false
let adsConfigured = false
let analyticsId: string | undefined
let lastPage: string | undefined
const measuredLeads = new Set<string>()

function externalReferrer() {
  try {
    const from = new URL(document.referrer)
    return ['https:', 'http:'].includes(from.protocol) ? from.origin : undefined
  } catch {
    return undefined
  }
}

function measurementLocation() {
  const current = new URL(window.location.href)
  const clean = new URL(current.pathname, current.origin)
  const markers = acquisitionMarkers(current.searchParams)
  if (markers?.source && markers.medium) {
    clean.searchParams.set('utm_source', markers.source)
    clean.searchParams.set('utm_medium', markers.medium)
    if (markers.campaign) clean.searchParams.set('utm_campaign', markers.campaign)
  }
  if (allowed.marketing) {
    for (const [key, value] of googleClickParams(current.searchParams)) clean.searchParams.set(key, value)
  }
  return clean.href
}

export function setGoogleMeasurementConsent(
  choices: Pick<ConsentChoices, 'analytics' | 'marketing'>,
  config: MeasurementConfig,
) {
  if (typeof window === 'undefined') return
  const production = config.production && ['www.plus-propre.fr', 'plus-propre.fr'].includes(window.location.hostname)
  const previewId = config.previewAnalyticsId
  const targetAnalyticsId = production
    ? GA4_ID
    : previewId && /^G-[A-Z0-9]+$/.test(previewId) && previewId !== GA4_ID
      ? previewId
      : undefined

  allowed = { marketing: production && choices.marketing, analytics: Boolean(targetAnalyticsId && choices.analytics) }
  if (!allowed.marketing) updatePhone(site.phone)
  if (!allowed.analytics) lastPage = undefined
  const target = window as GoogleWindow
  const consent = {
    ad_storage: allowed.marketing ? 'granted' : 'denied',
    ad_user_data: allowed.marketing ? 'granted' : 'denied',
    ad_personalization: 'denied',
    analytics_storage: allowed.analytics ? 'granted' : 'denied',
  }
  let loadId: string | undefined
  if (!initialized) {
    if (!allowed.marketing && !allowed.analytics) return
    target.dataLayer ??= []
    target.gtag ??= function gtag() {
      // Google expects an arguments object in the data layer.
      // eslint-disable-next-line prefer-rest-params
      target.dataLayer?.push(arguments)
    }
    target.gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'denied',
    })
    loadId = allowed.marketing ? ADS_ID : targetAnalyticsId
    initialized = true
  }
  target.gtag?.('consent', 'update', consent)
  if (loadId) target.gtag?.('js', new Date())
  if (allowed.analytics && analyticsId !== targetAnalyticsId) {
    analyticsId = targetAnalyticsId
    target.gtag?.('config', analyticsId, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: measurementLocation(),
      page_referrer: externalReferrer(),
    })
  }
  if (allowed.marketing && !adsConfigured) {
    target.gtag?.('config', ADS_ID, {
      allow_ad_personalization_signals: false,
      allow_enhanced_conversions: false,
      page_location: measurementLocation(),
      page_referrer: externalReferrer(),
    })
    target.gtag?.('config', PHONE_CONVERSION, {
      phone_conversion_number: site.phone.display,
      phone_conversion_callback: (formatted: string, mobile: string) => {
        if (!allowed.marketing || !/^\+?\d{6,15}$/.test(mobile) || !/^[+\d\s().-]+$/.test(formatted)) return
        updatePhone({ display: formatted, e164: mobile })
      },
    })
    adsConfigured = true
  }
  if (loadId) {
    const script = document.createElement('script')
    script.async = true
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + loadId
    document.head.appendChild(script)
  }
}

function pageFields() {
  return { page_location: measurementLocation(), page_referrer: lastPage ?? externalReferrer() }
}

export function trackPageView() {
  if (!allowed.analytics || !analyticsId) return
  const current = window.location.pathname
  if (lastPage && new URL(lastPage).pathname === current) return
  const target = window as GoogleWindow
  target.gtag?.('event', 'page_view', {
    send_to: analyticsId,
    ...pageFields(),
    page_title: document.title,
  })
  // Keep the previous path only. This avoids propagating campaign identifiers as referrers.
  lastPage = new URL(current, window.location.origin).href
}

export function trackQuoteConversion(transactionId: string, service: string | undefined) {
  if ((!allowed.analytics && !allowed.marketing) || measuredLeads.has(transactionId)) return
  measuredLeads.add(transactionId)
  const target = window as GoogleWindow
  if (allowed.analytics && analyticsId) {
    target.gtag?.('event', 'generate_lead', {
      send_to: analyticsId,
      page_location: measurementLocation(),
      service_type: serviceSlugs.find((slug) => slug === service) ?? 'autre',
    })
  }
  if (allowed.marketing) {
    target.gtag?.('event', 'conversion', {
      send_to: LEAD_CONVERSION,
      transaction_id: transactionId,
      page_location: measurementLocation(),
    })
  }
}

export function trackPhoneClick() {
  if (allowed.analytics && analyticsId) {
    const target = window as GoogleWindow
    target.gtag?.('event', 'click_to_call', { send_to: analyticsId, page_location: measurementLocation() })
  }
}
