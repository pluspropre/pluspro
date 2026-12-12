import { expect, test } from '@playwright/test'

test.beforeEach(({ baseURL }) => {
  const host = new URL(baseURL ?? 'http://localhost').hostname
  test.skip(['plus-propre.fr', 'www.plus-propre.fr'].includes(host), 'Run on an isolated deployment only')
})

test('campaign survives Next.js navigation and withdrawal clears it', async ({ page }) => {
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

test('refusal and isolated deployments do not load production tags', async ({ page }) => {
  await page.goto('/devis?type=fin-de-bail&surface=60&utm_source=apollo&utm_medium=email&utm_campaign=apollo_bureaux')
  const banner = page.getByRole('dialog', { name: 'Vos choix de confidentialité' })
  await banner.getByRole('button', { name: 'Tout refuser' }).click()
  await expect(banner).toBeHidden()
  expect(await page.evaluate(() => sessionStorage.getItem('pp-acquisition'))).toBeNull()
  await page.getByRole('button', { name: 'Gestion des cookies' }).click()
  await banner.getByRole('button', { name: 'Tout accepter' }).click()
  await expect(banner).toBeHidden()
  await expect(page.locator('script[src*="AW-17091561752"], script[src*="G-GX4R80XL7B"]')).toHaveCount(0)
})
