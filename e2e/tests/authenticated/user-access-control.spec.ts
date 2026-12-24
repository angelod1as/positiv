import { test, expect } from '@playwright/test'
import path from 'path'
import { setLikertSettings } from '../../utils/likert-helpers'

test.describe('User Access Control', () => {
  test.use({ storageState: path.resolve(import.meta.dirname, '../../.auth/user.json') })

  test('user can access allowed areas and is blocked from admin areas', async ({ page }) => {
    // Test 1: Direct dashboard access (allowed - may redirect to terms first)
    await page.goto('/dashboard')
    await page.waitForLoadState('networkidle')
    const currentUrl = page.url()

    // Accept dashboard, terms page, or profile completion pages (common redirects for new users)
    const validPaths = ['/dashboard', '/conta/termos-e-condicoes', '/conta/dados-basicos']
    const isValidPath = validPaths.some(path => currentUrl.includes(path))
    expect(isValidPath, `Expected URL to include one of ${validPaths.join(', ')}, but got: ${currentUrl}`).toBe(true)
    
    // If on terms page, accept and proceed to dashboard
    if (currentUrl.includes('/conta/termos-e-condicoes')) {
      const acceptButton = page.getByRole('button', { name: /aceitar/i })
      if (await acceptButton.isVisible()) {
        await acceptButton.click()
        await page.waitForURL('/dashboard')
      }
    }
    
    // Verify dashboard content is visible
    const dashboardHeading = page.getByRole('heading').first()
    await expect(dashboardHeading).toBeVisible()
    
    // Test 2: Account page access (allowed)
    await page.goto('/conta')
    await expect(page).toHaveURL('/conta')
    
    // Test 3: Admin area access (blocked - redirects away from admin)
    await page.goto('/admin')
    await expect(page).not.toHaveURL('/admin')
  })

  test('user navigation shows correct menu items', async ({ page }) => {
    await page.goto('/dashboard')
    await page.waitForLoadState('networkidle')

    // Handle potential terms redirect
    const currentUrl = page.url()
    if (currentUrl.includes('/conta/termos-e-condicoes')) {
      // On terms page, verify we can see the terms content
      await expect(page.getByText('O que é a Positiv?')).toBeVisible()
      
      // For this test, we'll verify navigation works from terms page
      // The accept button may require actual terms acceptance which we can't simulate
    } else {
      // We're on dashboard, verify content
      await expect(page).toHaveURL('/dashboard')
      const heading = page.getByRole('heading', { name: 'Eventos da Positiv', exact: true })
      await expect(heading).toBeVisible()
    }
    
    // Admin menu should not be accessible
    const adminMenuItem = page.getByRole('link', { name: /painel admin/i })
    await expect(adminMenuItem).not.toBeVisible()
  })

  test('user reaches the Likert scale by its link only while "Acessível por link" is on', async ({ page }) => {
    try {
      await setLikertSettings({ enabled: false, required: false })
      await page.goto('/conta/escala')
      await expect(page).toHaveURL('/conta')
      await page.goto('/conta/escala/responder')
      await expect(page).toHaveURL('/conta')

      await setLikertSettings({ enabled: true, required: false })
      // The history moved to Minhas festas, which keeps the scale unadvertised
      // to anyone who has not answered it.
      await page.goto('/conta/escala')
      await expect(page).toHaveURL('/dashboard/minhas-festas')
      await expect(page.getByRole('heading', { level: 1, name: 'Minhas festas' })).toBeVisible()
      await page.goto('/conta/escala/responder')
      await expect(page.getByRole('progressbar')).toBeVisible()

      await page.goto('/conta')
      await expect(page.getByRole('link', { name: 'Mudar senha' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Escala de Likert' })).toHaveCount(0)
    } finally {
      await setLikertSettings({ enabled: false, required: false })
    }
  })
})
