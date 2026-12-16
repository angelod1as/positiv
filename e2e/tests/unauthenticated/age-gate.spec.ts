import { test, expect } from '@playwright/test'

import { sharedSystemCopy } from '../../../app/copy/system/shared'
import { ageGateCopy } from '../../../app/copy/layout'
import { describeViolations, findViolations } from '../../utils/accessibility'

// WEB-150: a signed-out visitor is asked whether they are 18 or older on the
// first public page of the session. The rest of the suite arrives having said
// yes; this file starts from a browser that never answered.
test.describe('the age question', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  const question = (page: import('@playwright/test').Page) =>
    page.getByRole('alertdialog', { name: sharedSystemCopy.ageGateTitle })

  test('covers the page a visitor arrives on, and a yes lasts the session', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(question(page)).toBeVisible()
    await expect(question(page)).toContainText(sharedSystemCopy.ageGateQuestion)

    await page.getByRole('button', { name: ageGateCopy.yes }).click()
    await expect(question(page)).toBeHidden()

    // The server renders the question into the first HTML, so a fresh load
    // without the answer would show it right away.
    await page.goto('/entrar')
    await expect(page.getByRole('button', { name: ageGateCopy.yes })).toHaveCount(0)
  })

  test('sends a no out of the site', async ({ page }) => {
    await page.goto('/entrar')

    await expect(page.getByRole('link', { name: ageGateCopy.no })).toHaveAttribute(
      'href',
      'https://www.google.com',
    )
  })

  test('stays off the unsubscribe page an e-mail opens', async ({ page }) => {
    await page.goto('/newsletter/unsubscribe')

    await expect(page.locator('body')).toBeVisible()
    await expect(question(page)).toBeHidden()
  })

  for (const [viewport, size] of [
    ['desktop', { width: 1280, height: 720 }],
    ['mobile', { width: 390, height: 844 }],
  ] as const) {
    test(`meets WCAG 2.2 AA on ${viewport}`, async ({ page }) => {
      await page.setViewportSize(size)
      await page.goto('/')
      await expect(question(page)).toBeVisible()

      const violations = await findViolations(page)
      expect(violations, describeViolations(violations)).toEqual([])
    })
  }
})
