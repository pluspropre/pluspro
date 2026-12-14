import { describe, expect, it } from 'vitest'
import { acquisitionRows, detectAcquisition, validatedAcquisition } from './acquisition'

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
    expect(detectAcquisition(url(), 'https://www.google.com/search')).toBeNull()
    expect(detectAcquisition(url(), 'https://www.google.com')).toBeNull()
    expect(detectAcquisition(url(), 'https://www.plus-propre.fr/')).toBeNull()
    expect(detectAcquisition(url(), 'https://www.google.com.example.org')).toBeNull()
  })

  it('keeps contradictory or unsupported campaign signals unknown', () => {
    expect(detectAcquisition(url('gclid=valid_Shaped_Marker123&utm_source=facebook&utm_medium=social'), '')).toBeNull()
    expect(detectAcquisition(url('utm_source=solocal&utm_medium=referral&utm_campaign=bureaux_strasbourg'), '')).toBeNull()
    expect(detectAcquisition(url('utm_source=google&utm_source=facebook&utm_medium=cpc'), '')).toBeNull()
    expect(detectAcquisition(url('utm_source=unknown&utm_medium=social'), 'https://www.google.fr/search')).toBeNull()
  })

  it('accepts only known source and campaign values and displays an unknown source explicitly', () => {
    const detected = validatedAcquisition({ source: 'google_ads', campaign: 'fin_de_bail_strasbourg', gclid: 'extra' })
    expect(detected).toEqual({ source: 'google_ads', campaign: 'fin_de_bail_strasbourg' })
    expect(acquisitionRows(detected)).toEqual([
      ['Source détectée', 'Google Ads'],
      ['Campagne détectée', 'Fin de bail'],
    ])
    expect(validatedAcquisition({ source: 'solocal', campaign: 'fin_de_bail_strasbourg' })).toBeNull()
    expect(validatedAcquisition(undefined)).toBeNull()
    expect(acquisitionRows(null)).toEqual([['Attribution', 'Source inconnue']])
  })
})
