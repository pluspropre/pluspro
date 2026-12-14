import { afterEach, expect, it, vi } from 'vitest'
import type { DetectedAcquisition } from '@/lib/acquisition'
import { sendQuoteEmails } from './quoteEmails'

vi.mock('@/lib/env.server', () => ({
  serverEnv: {
    RESEND_API_KEY: 'test-not-a-resend-key',
    EMAIL_FROM: 'Devis +Propre <devis@example.org>',
    QUOTE_NOTIFICATION_TO: 'interne@example.org',
  },
}))

afterEach(() => vi.unstubAllGlobals())

const quote = {
  type: 'fin-de-bail',
  client: 'particulier' as const,
  surface: 60,
  frequency: 'ponctuelle',
  postalCode: '67000',
  city: 'Strasbourg',
  fullName: 'Prospect de recette',
  email: 'demande@example.org',
  phone: '0612345678',
  consent: true as const,
}

it.each<{ acquisition: DetectedAcquisition | null; internalText: string[] }>([
  {
    acquisition: { source: 'google_ads', campaign: 'bureaux_strasbourg' },
    internalText: ['Source détectée', 'Google Ads', 'Campagne détectée', 'Bureaux'],
  },
  { acquisition: null, internalText: ['Source inconnue'] },
])('includes attribution only in the internal notification ($acquisition)', async ({ acquisition, internalText }) => {
  const fetch = vi.fn<(url: string, options: RequestInit) => Promise<Response>>(async () =>
    Response.json({ id: 'test-email' }, { status: 201 }),
  )
  vi.stubGlobal('fetch', fetch)
  expect(await sendQuoteEmails(quote, 'https://example.org/admin/demandes/fixture', acquisition)).toEqual({ sent: true })
  expect(fetch).toHaveBeenCalledTimes(2)
  const messages = fetch.mock.calls.map(([, options]) => JSON.parse(String(options.body)))
  const internal = messages.find((message) => message.to === 'interne@example.org')
  const confirmation = messages.find((message) => message.to === quote.email)
  expect(internal?.html).toContain('/admin/demandes/fixture')
  for (const text of internalText) {
    expect(internal?.html).toContain(text)
    expect(confirmation?.html).not.toContain(text)
  }
  expect(confirmation?.html).toContain(quote.fullName)
  expect(confirmation?.html).not.toContain('/admin/demandes/')
})
