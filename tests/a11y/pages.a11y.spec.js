import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

const pages = [
  { name: 'estimator', path: '/', ready: 'How much life cover would your family need?' },
  { name: 'how it works', path: '/how-it-works', ready: 'How the estimate works' },
  { name: 'not found', path: '/no-such-page', ready: 'This page doesn’t exist' },
]

const scan = (page) => new AxeBuilder({ page }).withTags(WCAG).analyze()

for (const { name, path, ready } of pages) {
  test(`${name} page has no WCAG 2.2 AA violations`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: ready })).toBeVisible()
    const { violations } = await scan(page)
    expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
  })
}

test('estimator stays accessible after the user changes inputs', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Existing life cover').fill('5000000')
  await expect(page.getByTestId('gap')).toHaveText('$0')
  const { violations } = await scan(page)
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([])
})

test('the form can be completed with a keyboard alone', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Annual income').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Years to replace income')).toBeFocused()
})
