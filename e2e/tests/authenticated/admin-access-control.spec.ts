import { test, expect } from '@playwright/test'
import path from 'path'
import { AdminSettingsPage } from '../../pages/admin/AdminSettingsPage'
import { setLikertSettings } from '../../utils/likert-helpers'

test.describe('Admin Access Control', () => {
  test.use({ storageState: path.resolve(import.meta.dirname, '../../.auth/admin.json') })

  test('admin has full access to all areas', async ({ page }) => {
    // Test 1: Dashboard access (allowed - may redirect to terms first)
    await page.goto('/dashboard')
    const currentUrl = page.url()
    
    // Accept either dashboard or terms page
    expect(currentUrl.includes('/dashboard') || currentUrl.includes('/conta/termos-e-condicoes')).toBe(true)
    
    // If on terms page, accept and proceed
    if (currentUrl.includes('/conta/termos-e-condicoes')) {
      const acceptButton = page.getByRole('button', { name: /aceitar/i })
      if (await acceptButton.isVisible()) {
        await acceptButton.click()
        await page.waitForURL('/dashboard')
      }
    }
    
    // Test 2: Admin panel access (allowed)
    await page.goto('/admin')
    await expect(page).toHaveURL('/admin')
    
    // Verify admin panel content
    await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible()

    // The dashboard keeps only what needs the admin now, in this order
    const sections = page.getByRole('heading', { level: 2 })
    await expect(sections).toHaveText([
      'Eventos em andamento',
      'Perfis pendentes de aprovação',
      'Escala de Likert',
      'Feedbacks recentes',
    ])

    // The seed has events open for applications, each with its numbers
    const openEventCard = page
      .getByTestId('admin-event-card')
      .filter({ hasText: 'Evento Com Inscrições Abertas 1' })
    await expect(openEventCard.getByRole('list', { name: 'Números do evento' })).toHaveText(
      /Candidaturas\d+Aceites\d+Pagos\d+/,
    )

    await expect(page.getByRole('link', { name: 'Ver perfis' })).toHaveAttribute('href', '/admin/perfis')

    // The table of every event lives on Eventos now
    await expect(page.locator('[data-testid="ag-data-table-admin-events"]')).toHaveCount(0)
    
    // Test 3: Account page access (allowed)
    await page.goto('/conta')
    await expect(page).toHaveURL('/conta')
  })

  test('admin can navigate between admin and regular areas', async ({ page }) => {
    // Start at admin panel
    await page.goto('/admin')
    await expect(page).toHaveURL('/admin')
    
    // Verify admin content is loaded
    await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible()
    
    // Navigate to regular dashboard
    await page.goto('/dashboard')
    const dashboardUrl = page.url()
    
    // Admin might also be redirected to terms - verify navigation works
    if (dashboardUrl.includes('/conta/termos-e-condicoes')) {
      // On terms page, verify content
      await expect(page.getByText('O que é a Positiv?')).toBeVisible()
    } else {
      // On dashboard, verify content
      await expect(page).toHaveURL('/dashboard') 
      const heading = page.getByRole('heading', { name: 'Eventos da Positiv', exact: true })
      await expect(heading).toBeVisible()
    }
    
    // Navigate back to admin area
    await page.goto('/admin')
    await expect(page).toHaveURL('/admin')
  })

  test('admin sees the Likert scale whatever the switches say, and turns them in Configurações', async ({ page }) => {
    const settings = new AdminSettingsPage(page)
    const likertLink = () => page.getByRole('link', { name: 'Escala de Likert' })

    try {
      await setLikertSettings({ enabled: false, required: false })

      await page.goto('/conta/escala/responder')
      await expect(page).toHaveURL('/conta/escala/responder')
      await expect(page.getByRole('progressbar')).toBeVisible()

      await settings.navigate()
      await expect(settings.likertAccessSwitch()).not.toBeChecked()
      await expect(settings.likertRequiredSwitch()).not.toBeChecked()

      await settings.setLikertSwitch('access', true)
      await settings.setLikertSwitch('required', true)
      await settings.navigate()
      await expect(settings.likertAccessSwitch()).toBeChecked()
      await expect(settings.likertRequiredSwitch()).toBeChecked()

      await page.goto('/conta')
      await expect(likertLink()).toBeVisible()

      await settings.navigate()
      await settings.setLikertSwitch('access', false)
      await settings.setLikertSwitch('required', false)
      await settings.navigate()
      await expect(settings.likertAccessSwitch()).not.toBeChecked()
      await expect(settings.likertRequiredSwitch()).not.toBeChecked()

      await page.goto('/conta')
      await expect(page.getByRole('link', { name: 'Mudar senha' })).toBeVisible()
      await expect(likertLink()).toHaveCount(0)
    } finally {
      await setLikertSettings({ enabled: false, required: false })
    }
  })
})
