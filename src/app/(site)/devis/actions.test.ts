import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONSENT_VERSION, noConsent, serializeConsent } from '@/lib/consent'
import { submitQuote } from './actions'

const mocks = vi.hoisted(() => ({
  cookies: vi.fn(),
  headers: vi.fn(),
  db: vi.fn(),
  mail: vi.fn(),
}))

vi.mock('next/headers', () => ({ cookies: mocks.cookies, headers: mocks.headers }))
vi.mock('@/lib/supabase/admin', () => ({ createSupabaseAdminClient: mocks.db }))
vi.mock('@/lib/email/quoteEmails', () => ({ sendQuoteEmails: mocks.mail }))
vi.mock('@/lib/env.server', () => ({ serverEnv: {} }))

const quote = () => ({
  type: 'fin-de-bail',
  client: 'particulier',
  surface: 60,
  frequency: 'ponctuelle',
  postalCode: '67000',
  city: 'Strasbourg',
  fullName: 'Test recette',
  email: 'preview@example.org',
  phone: '0612345678',
  consent: true,
  startedAt: Date.now() - 10_000,
  submissionId: '4a478542-c952-4c72-82e4-0ddc098f59ee',
  detectedAcquisition: { source: 'google_ads', campaign: 'fin_de_bail_strasbourg' },
  declaredAcquisition: 'facebook',
})

function database(previous = false) {
  const replay = vi.fn().mockResolvedValue({ data: previous ? { id: 'existing' } : null })
  const single = vi.fn().mockResolvedValue({ data: { id: 'persisted' } })
  const insert = vi.fn().mockReturnValue({ select: () => ({ single }) })
  mocks.db.mockReturnValue({
    from: () => ({
      select: (_column: string, count: unknown) =>
        count
          ? { eq: () => ({ gte: async () => ({ count: 0 }) }) }
          : { eq: () => ({ eq: () => ({ maybeSingle: replay }) }) },
      insert,
    }),
  })
  return { insert, single, replay }
}

describe('submitQuote', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('VERCEL_ENV', 'preview')
    mocks.cookies.mockResolvedValue({ get: () => undefined })
    mocks.headers.mockResolvedValue(new Headers({ host: 'localhost:3000' }))
  })
  afterEach(() => vi.unstubAllEnvs())

  it('does not expose a conversion receipt for a honeypot or an already recorded submission', async () => {
    expect(await submitQuote({ ...quote(), website: 'bot' })).toEqual({ ok: true, recorded: false })
    expect(mocks.db).not.toHaveBeenCalled()
    const { insert } = database(true)
    expect(await submitQuote(quote())).toEqual({ ok: true, recorded: false })
    expect(insert).not.toHaveBeenCalled()
    expect(mocks.mail).not.toHaveBeenCalled()
  })

  it('records an unknown source when attribution consent was not granted, even with a legacy field', async () => {
    const { insert } = database()
    expect(await submitQuote(quote())).toEqual({
      ok: true,
      recorded: true,
      receipt: 'persisted',
      analyticsVercel: false,
    })
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        utm: null,
        submission_id: quote().submissionId,
      }),
    )
    expect(mocks.mail).not.toHaveBeenCalled()
  })

  it('asks a visitor to retry when a restored draft is submitted too soon', async () => {
    const submission = quote()
    expect(await submitQuote({ ...submission, startedAt: Date.now() })).toEqual({
      ok: false,
      error: 'Attendez quelques secondes puis réessayez d’envoyer votre demande.',
    })
    expect(mocks.db).not.toHaveBeenCalled()
    expect(mocks.mail).not.toHaveBeenCalled()

    const { insert } = database()
    expect(await submitQuote(submission)).toMatchObject({ ok: true, recorded: true })
    expect(insert).toHaveBeenCalledOnce()
  })

  it('only uses production storage and notifications on the live production hostname', async () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    database()
    expect(await submitQuote(quote())).toMatchObject({ ok: true, analyticsVercel: false })
    expect(mocks.db).toHaveBeenLastCalledWith(false)
    expect(mocks.mail).not.toHaveBeenCalled()

    mocks.headers.mockResolvedValue(new Headers({ host: 'www.plus-propre.fr' }))
    mocks.cookies.mockResolvedValue({
      get: () => ({ value: serializeConsent({ ...noConsent, v: CONSENT_VERSION, ts: Date.now(), attribution: true }) }),
    })
    expect(await submitQuote(quote())).toMatchObject({ ok: true, analyticsVercel: true })
    expect(mocks.db).toHaveBeenLastCalledWith(true)
    expect(mocks.mail).toHaveBeenCalledOnce()
    expect(mocks.mail).toHaveBeenCalledWith(
      expect.not.objectContaining({ declaredAcquisition: expect.anything() }),
      expect.stringContaining('/admin/demandes/persisted'),
      quote().detectedAcquisition,
    )
  })

  it('stores only the detected source with consent and never returns a receipt when the insert fails', async () => {
    mocks.cookies.mockResolvedValue({
      get: () => ({ value: serializeConsent({ ...noConsent, v: CONSENT_VERSION, ts: Date.now(), attribution: true }) }),
    })
    const { insert, single } = database()
    single.mockResolvedValue({ error: { code: '500' } })
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(await submitQuote(quote())).toMatchObject({ ok: false })
    } finally {
      errorLog.mockRestore()
    }
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        utm: { detected: quote().detectedAcquisition },
      }),
    )
    expect(mocks.mail).not.toHaveBeenCalled()
  })

  it('handles a concurrent duplicate without issuing a second receipt or notification', async () => {
    const { single, replay } = database()
    single.mockResolvedValue({ error: { code: '23505' } })
    replay.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: { id: 'concurrent' } })
    expect(await submitQuote(quote())).toEqual({ ok: true, recorded: false })
    expect(mocks.mail).not.toHaveBeenCalled()
  })
})
