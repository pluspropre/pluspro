import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONSENT_VERSION, noConsent, parseConsent, serializeConsent } from './consent'

it('renews old consent and keeps four independent choices', () => {
  expect(parseConsent(encodeURIComponent(JSON.stringify({ v: 3, ts: Date.now(), marketing: true })))).toBeNull()
  const state = { ...noConsent, v: CONSENT_VERSION, ts: Date.now(), analytics: true, attribution: true }
  expect(parseConsent(serializeConsent(state))).toEqual(state)
})

describe('Google measurement', () => {
  beforeEach(() => vi.resetModules())
  afterEach(() => vi.unstubAllGlobals())

  function mockBrowser(url = 'https://www.plus-propre.fr/services/fin-de-bail') {
    const gtag = vi.fn()
    const appendChild = vi.fn()
    const location = new URL(url)
    vi.stubGlobal('window', { location, gtag, dataLayer: [] })
    vi.stubGlobal('document', {
      createElement: () => ({}),
      head: { appendChild },
      title: 'Fin de bail',
      referrer: 'https://www.google.fr/search?q=contact%40example.org',
    })
    return { gtag, appendChild, location }
  }

  it('loads one tag, routes events to the right destination, and deduplicates leads', async () => {
    const { gtag, appendChild, location } = mockBrowser(
      'https://www.plus-propre.fr/services/fin-de-bail?email=test@example.org&utm_source=google&utm_medium=cpc&utm_campaign=fin_de_bail_strasbourg',
    )
    const { setGoogleMeasurementConsent, trackQuoteConversion, trackPageView, trackPhoneClick } =
      await import('./googleAds')
    const production = { production: true }
    setGoogleMeasurementConsent(noConsent, production)
    trackQuoteConversion('early', 'fin-de-bail')
    expect(gtag).not.toHaveBeenCalled()

    setGoogleMeasurementConsent({ analytics: true, marketing: false }, production)
    trackPageView()
    trackPageView()
    trackPhoneClick()
    expect(gtag).not.toHaveBeenCalledWith('config', 'AW-17091561752', expect.anything())
    expect(gtag).toHaveBeenCalledWith(
      'event',
      'page_view',
      expect.objectContaining({
        send_to: 'G-GX4R80XL7B',
        page_location:
          'https://www.plus-propre.fr/services/fin-de-bail?utm_source=google&utm_medium=cpc&utm_campaign=fin_de_bail_strasbourg',
        page_referrer: 'https://www.google.fr',
      }),
    )
    expect(gtag).toHaveBeenCalledWith('event', 'click_to_call', expect.objectContaining({ send_to: 'G-GX4R80XL7B' }))
    expect(gtag.mock.calls.filter((call) => call[1] === 'conversion')).toHaveLength(0)
    location.pathname = '/devis'
    location.search = '?type=fin-de-bail'
    trackPageView()
    expect(gtag.mock.calls.filter((call) => call[1] === 'page_view')).toHaveLength(2)

    setGoogleMeasurementConsent({ analytics: true, marketing: true }, production)
    expect(appendChild).toHaveBeenCalledOnce()
    trackQuoteConversion('saved-id', 'fin-de-bail')
    trackQuoteConversion('saved-id', 'fin-de-bail')
    expect(gtag.mock.calls.filter((call) => call[1] === 'generate_lead')).toHaveLength(1)
    expect(gtag.mock.calls.filter((call) => call[1] === 'conversion')).toHaveLength(1)
    expect(gtag).toHaveBeenCalledWith(
      'event',
      'conversion',
      expect.objectContaining({
        send_to: 'AW-17091561752/J-gYCIyQxv0bEJiS8tU_',
        transaction_id: 'saved-id',
      }),
    )

    setGoogleMeasurementConsent(noConsent, production)
    const calls = gtag.mock.calls.length
    trackQuoteConversion('after-withdrawal', 'fin-de-bail')
    trackPageView()
    trackPhoneClick()
    expect(gtag).toHaveBeenCalledTimes(calls)
  })

  it('blocks both production destinations in Preview and accepts only a separate QA flow', async () => {
    const { gtag, appendChild } = mockBrowser('https://preview.vercel.app/devis')
    const { setGoogleMeasurementConsent, trackQuoteConversion } = await import('./googleAds')
    const yes = { analytics: true, marketing: true }
    setGoogleMeasurementConsent(yes, { production: false, previewAnalyticsId: 'G-GX4R80XL7B' })
    trackQuoteConversion('blocked', undefined)
    expect(gtag).not.toHaveBeenCalled()
    setGoogleMeasurementConsent(yes, { production: false, previewAnalyticsId: 'G-SEPARATE9' })
    trackQuoteConversion('qa', undefined)
    expect(appendChild).toHaveBeenCalledOnce()
    expect(gtag).toHaveBeenCalledWith('event', 'generate_lead', expect.objectContaining({ send_to: 'G-SEPARATE9' }))
    expect(JSON.stringify(gtag.mock.calls)).not.toMatch(/AW-17091561752|G-GX4R80XL7B/)
  })

  it('restores the original phone on withdrawal and ignores late callbacks', async () => {
    const { gtag } = mockBrowser()
    const { setGoogleMeasurementConsent, getAdvertisingPhone, getDefaultPhone } = await import('./googleAds')
    const production = { production: true }
    setGoogleMeasurementConsent({ analytics: false, marketing: true }, production)
    const config = gtag.mock.calls.find((call) => call[1] === 'AW-17091561752/VO-XCPXv_sEdEJiS8tU_')?.[2]
    expect(config.phone_conversion_number).toBe('07 65 55 11 11')
    config.phone_conversion_callback('invalid', 'invalid')
    expect(getAdvertisingPhone()).toEqual(getDefaultPhone())
    config.phone_conversion_callback('01 23 45 67 89', '+33123456789')
    expect(getAdvertisingPhone()).toEqual({ display: '01 23 45 67 89', e164: '+33123456789' })
    setGoogleMeasurementConsent(noConsent, production)
    config.phone_conversion_callback('01 23 45 67 89', '+33123456789')
    expect(getAdvertisingPhone()).toEqual(getDefaultPhone())
  })
})
