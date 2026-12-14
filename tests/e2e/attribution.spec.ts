import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'

async function isolateExternalRequests(page: Page, baseURL?: string) {
  const origin = new URL(baseURL ?? 'http://localhost:3000').origin
  const googleLoads: string[] = []
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
      googleLoads.push(url.searchParams.get('id') ?? '')
      return route.fulfill({ contentType: 'application/javascript', body: '/* isolated GA4 test */' })
    }
    return route.abort()
  })
  return googleLoads
}

test.beforeEach(({ baseURL }) => {
  const host = new URL(baseURL ?? 'http://localhost').hostname
  test.skip(['plus-propre.fr', 'www.plus-propre.fr'].includes(host), 'Run on an isolated deployment only')
})

test('campaign survives Next.js navigation and withdrawal clears it', async ({ page, baseURL }) => {
  await isolateExternalRequests(page, baseURL)
  await page.goto('/services/fin-de-bail?utm_source=google&utm_medium=cpc&utm_campaign=fin_de_bail_strasbourg')
  const banner = page.getByRole('dialog', { name: 'Vos choix de confidentialité' })
  await banner.getByRole('button', { name: 'Personnaliser' }).click()
  await banner.getByRole('checkbox', { name: /Origine de votre demande/ }).check()
  await banner.getByRole('button', { name: 'Enregistrer mes choix' }).click()
  await page.locator('main').getByRole('link', { name: 'Demander un devis', exact: true }).first().click()
  await expect(page.getByText('Étape 2 sur 3')).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('pp-acquisition') ?? 'null')?.data)).toEqual({
    source: 'google_ads',
    campaign: 'fin_de_bail_strasbourg',
  })
  expect(new URL(page.url()).searchParams.has('utm_campaign')).toBe(false)
  await page.getByRole('button', { name: 'Gestion des cookies' }).click()
  await banner.getByRole('button', { name: 'Tout refuser' }).click()
  await expect(banner).toBeHidden()
  expect(await page.evaluate(() => sessionStorage.getItem('pp-acquisition'))).toBeNull()
})

test('refusal and isolated deployments do not load production tags', async ({ page, baseURL }) => {
  const googleLoads = await isolateExternalRequests(page, baseURL)
  await page.goto('/devis?type=fin-de-bail&surface=60&utm_source=apollo&utm_medium=email&utm_campaign=apollo_bureaux')
  const banner = page.getByRole('dialog', { name: 'Vos choix de confidentialité' })
  await banner.getByRole('button', { name: 'Tout refuser' }).click()
  await expect(banner).toBeHidden()
  expect(await page.evaluate(() => sessionStorage.getItem('pp-acquisition'))).toBeNull()
  await page.getByRole('button', { name: 'Gestion des cookies' }).click()
  await banner.getByRole('button', { name: 'Tout accepter' }).click()
  await expect(banner).toBeHidden()
  await expect(page.locator('script[src*="AW-17091561752"], script[src*="G-GX4R80XL7B"]')).toHaveCount(0)
  expect(googleLoads).not.toContain('AW-17091561752')
  expect(googleLoads).not.toContain('G-GX4R80XL7B')
})

test('a new arrival with ambiguous markers clears the previous source', async ({ page, baseURL }) => {
  await isolateExternalRequests(page, baseURL)
  await page.goto('/services/fin-de-bail?utm_source=solocal&utm_medium=referral')
  await page.getByRole('button', { name: 'Tout accepter' }).click()
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('pp-acquisition'))).toContain('solocal')
  await page.goto('/devis?type=fin-de-bail&surface=60&gclid=qa_simulation_braid_20261214&utm_source=facebook&utm_medium=social')
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('pp-acquisition'))).toBeNull()
})

const quoteDb = process.env.QUOTE_PREVIEW_SUPABASE_URL
const quoteKey = process.env.QUOTE_PREVIEW_SUPABASE_SECRET_KEY
const analyticsId = process.env.PREVIEW_GA4_MEASUREMENT_ID
const loopback = (url?: string) => ['localhost', '127.0.0.1'].includes(URL.parse(url ?? '')?.hostname ?? '')

const journeys = [
  { channel: 'Google Ads', query: 'utm_source=google&utm_medium=cpc&utm_campaign=fin_de_bail_strasbourg', source: 'google_ads', campaign: 'fin_de_bail_strasbourg' },
  { channel: 'Google Ads sur iPhone', query: 'gbraid=qa_simulation_braid_20261214', source: 'google_ads' },
  { channel: 'Google naturel', query: 'utm_source=google&utm_medium=organic', source: 'google_organic' },
  { channel: 'Origine Google ambiguë', referrer: 'https://www.google.fr/' },
  { channel: 'Solocal', referrer: 'https://www.pagesjaunes.fr/', source: 'solocal' },
  { channel: 'Instagram', query: 'utm_source=instagram&utm_medium=social&utm_campaign=instagram_publications', source: 'instagram', campaign: 'instagram_publications' },
  { channel: 'Facebook', referrer: 'https://l.facebook.com/', source: 'facebook' },
  { channel: 'LinkedIn', referrer: 'https://www.linkedin.com/', source: 'linkedin' },
  { channel: 'Google Maps', query: 'utm_source=google_maps&utm_medium=organic&utm_campaign=fiche_etablissement', source: 'google_maps', campaign: 'fiche_etablissement' },
  { channel: 'Arrivée sans référent', query: '' },
  { channel: 'Refus du suivi', query: 'utm_source=solocal&utm_medium=referral', refuse: true },
  { channel: 'Retrait en cours de parcours', query: 'utm_source=google&utm_medium=organic', withdraw: true },
]

for (const journey of journeys) {
  test(`devis enregistré · ${journey.channel}`, async ({ page, request, baseURL }, testInfo) => {
    test.skip(!loopback(baseURL) || !loopback(quoteDb) || !quoteKey || !analyticsId || analyticsId === 'G-GX4R80XL7B',
      'Requires a local quote database and a synthetic GA4 ID')
    const isolatedGoogleLoads = await isolateExternalRequests(page, baseURL)
    const campaign = journey.campaign ? { campaign: journey.campaign } : {}
    const expected = journey.source ? { detected: { source: journey.source, ...campaign } } : null
    const email = `qa-${testInfo.workerIndex}-${randomUUID()}@example.org`
    await page.goto(`/services/fin-de-bail?${journey.query ?? ''}`, { referer: journey.referrer })
    const banner = page.getByRole('dialog', { name: 'Vos choix de confidentialité' })
    await expect(banner).toBeVisible()
    expect(isolatedGoogleLoads).toEqual([])
    await banner.getByRole('button', { name: journey.refuse ? 'Tout refuser' : 'Tout accepter' }).click()
    await page.locator('main').getByRole('link', { name: 'Demander un devis', exact: true }).first().click()
    await expect(page.getByText('Étape 2 sur 3')).toBeVisible()
    if (journey.withdraw) {
      await page.getByRole('button', { name: 'Gestion des cookies' }).click()
      await Promise.all([
        page.waitForEvent('framenavigated', (frame) => frame === page.mainFrame()),
        banner.getByRole('button', { name: 'Tout refuser' }).click(),
      ])
      await expect(banner).toBeHidden()
    }
    if (journey.source === 'google_ads' && journey.campaign) {
      await page.reload()
      await expect(page.getByText('Étape 2 sur 3')).toBeVisible()
    }
    await page.getByLabel('Surface (m²)').fill('60')
    await page.getByLabel('Code postal').fill('67000')
    await page.getByLabel('Ville').fill('Strasbourg')
    await page.getByRole('button', { name: 'Continuer', exact: true }).click()
    await page.getByLabel('Nom et prénom').fill('Prospect de recette')
    await page.getByLabel('E-mail', { exact: true }).fill(email)
    await page.getByLabel('Téléphone', { exact: true }).fill('0612345678')
    await expect(page.getByText('Comment nous avez-vous connus ?', { exact: false })).toHaveCount(0)
    await page.getByRole('checkbox', { name: /J’accepte que \+Propre/ }).check()
    const stepReady = Date.now()
    const leadEvents = () => page.evaluate(() => {
      const layer = (window as Window & { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []
      return layer.map((entry) => Array.from(entry)).filter((entry) => entry[1] === 'generate_lead' || entry[1] === 'conversion')
    })
    expect(await leadEvents()).toEqual([])
    await expect.poll(() => Date.now(), { timeout: 5000 }).toBeGreaterThan(stepReady + 3050)
    await page.getByRole('button', { name: 'Envoyer ma demande' }).click()
    await expect(page).toHaveURL(/\/devis\/merci$/)
    const records = new URL('/rest/v1/quote_requests', quoteDb)
    records.search = new URLSearchParams({ email: `eq.${email}`, select: 'utm,submission_id' }).toString()
    const result = await request.get(records.href, { headers: { apikey: quoteKey! } })
    expect(result.ok()).toBeTruthy()
    expect(await result.json()).toEqual([{ utm: expected, submission_id: expect.any(String) }])
    expect(isolatedGoogleLoads.every((id) => id === analyticsId)).toBe(true)
    const emitsLead = !journey.refuse && !journey.withdraw
    expect(await leadEvents()).toEqual(emitsLead
      ? [['event', 'generate_lead', expect.objectContaining({ send_to: analyticsId, service_type: 'fin-de-bail' })]]
      : [])
    await page.reload()
    expect(await leadEvents()).toEqual([])
  })
}
