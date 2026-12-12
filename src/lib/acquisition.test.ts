import { describe, expect, it } from 'vitest'
import { detectAcquisition, validatedAcquisition } from './acquisition'
import { acquisitionRows } from './email/quoteEmails'

describe('acquisition', () => {
  const url = (query = '') => new URL('https://www.plus-propre.fr/services/fin-de-bail?' + query)

  it.each(['fin_de_bail_strasbourg', 'bureaux_strasbourg', 'cabinets_medicaux_strasbourg'])(
    'uses the campaign marker for %s independently of the landing service',
    (campaign) =>
      expect(detectAcquisition(url(`utm_source=google&utm_medium=cpc&utm_campaign=${campaign}`), '')).toEqual({
        source: 'google_ads',
        campaign,
      }),
  )

  it.each([
    ['google_maps', 'organic', 'fiche_etablissement', 'google_maps'],
    ['solocal', 'referral', 'pagesjaunes', 'solocal'],
    ['facebook', 'social', 'facebook_publications', 'facebook'],
    ['instagram', 'social', 'instagram_publications', 'instagram'],
    ['linkedin', 'social', 'linkedin_publications', 'linkedin'],
    ['apollo', 'email', 'apollo_cabinets_medicaux', 'email'],
  ])('recognizes the defined channel %s', (source, medium, campaign, expected) => {
    expect(detectAcquisition(url(`utm_source=${source}&utm_medium=${medium}&utm_campaign=${campaign}`), '')).toEqual({
      source: expected,
      campaign,
    })
  })

  it('keeps a bare click unassigned to a specific campaign and ignores test identifiers', () => {
    expect(detectAcquisition(url('gclid=valid_Shaped_Marker123'), '')).toEqual({ source: 'google_ads' })
    expect(detectAcquisition(url('gclid=TeSter'), '')).toBeNull()
    expect(detectAcquisition(url(), 'https://www.google.com')).toEqual({ source: 'google_organic' })
    expect(detectAcquisition(url(), 'https://www.plus-propre.fr/')).toBeNull()
    expect(detectAcquisition(url(), 'https://www.google.com.example.org')).toBeNull()
  })

  it('enforces explicit consent for detection and rejects mismatched or unrecognized values', () => {
    const form = {
      detectedAcquisition: { source: 'google_ads', campaign: 'fin_de_bail_strasbourg', gclid: 'extra' },
      declaredAcquisition: 'facebook',
    }
    expect(acquisitionRows(validatedAcquisition(form, false))).toEqual([['Source déclarée', 'Facebook']])
    expect(acquisitionRows(validatedAcquisition(form, true))).toEqual([
      ['Source détectée', 'Google Ads'],
      ['Campagne détectée', 'Fin de bail'],
      ['Source déclarée', 'Facebook'],
    ])
    expect(
      validatedAcquisition({ detectedAcquisition: { source: 'solocal', campaign: 'fin_de_bail_strasbourg' } }, true),
    ).toEqual({})
    expect(acquisitionRows({})).toEqual([['Source d’acquisition', 'Inconnue']])
  })
})
