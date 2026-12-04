import { test, expect } from '@playwright/test'
import { homepageCopy } from '../../../app/copy/homepage'
import { errorsCopy } from '../../../app/copy/errors'
import { analyticsOptOutCopy } from '../../../app/copy/privacy'
import { rulesSystemCopy } from '../../../app/copy/system/rules'
import { testPageContent } from '../../fixtures/test-page-content'
import { SitePage } from '../../pages/SitePage'

// The e2e suite asserts against one Page the seed owns, never against
// Editor-managed content, so deleting or renaming a real Page cannot break it.
const {
  address: TEST_PAGE_ADDRESS,
  sentinel: TEST_PAGE_SENTINEL,
  aboutTitle: ABOUT_SECTION_TITLE,
  richTextHeading: RICH_TEXT_HEADING,
  founderName: FOUNDER_NAME,
  imageAlt: IMAGE_SECTION_ALT,
  statsTitle: STATS_SECTION_TITLE,
  chartTitle: CHART_SECTION_TITLE,
  chartSummary: CHART_SECTION_SUMMARY,
  ruleTitle: RULE_TITLE,
  seoDescription: SEO_DESCRIPTION,
} = testPageContent
// Computed by the app from the seeded comparison, 22% in 2025 to 31% in 2026.
const STATS_SECTION_CHANGE = '+9 pontos'
// The seeded 100% bar's largest part, written in full by the data table.
const CHART_SECTION_VALUE = 'R$ 12.400'
const CANONICAL = `https://www.positivparty.com${TEST_PAGE_ADDRESS}`

test.describe('Pages from Sanity', () => {
  test('the test Page loads and renders its header and every Section', async ({
    page,
  }) => {
    const sitePage = new SitePage(page)

    const response = await sitePage.goto(TEST_PAGE_ADDRESS)

    expect(response?.status()).toBe(200)
    await expect(sitePage.title).toBeVisible()
    await expect(page.getByText(TEST_PAGE_SENTINEL)).toBeVisible()
    await expect(sitePage.sectionTitle(ABOUT_SECTION_TITLE)).toBeVisible()
    await expect(sitePage.sectionTitle(RICH_TEXT_HEADING)).toBeVisible()
    await expect(sitePage.personName(FOUNDER_NAME)).toBeVisible()
    await expect(page.getByRole('img', { name: IMAGE_SECTION_ALT })).toBeVisible()
    await expect(sitePage.sectionTitle(STATS_SECTION_TITLE)).toBeVisible()
    await expect(page.getByText(STATS_SECTION_CHANGE)).toBeVisible()

    const chartSection = page
      .locator('section')
      .filter({ has: sitePage.sectionTitle(CHART_SECTION_TITLE) })
    await expect(chartSection.getByText(CHART_SECTION_SUMMARY)).toBeVisible()
    await chartSection
      .getByRole('button', { name: homepageCopy.chart.viewData })
      .click()
    await expect(
      chartSection
        .getByRole('table', { name: CHART_SECTION_TITLE })
        .getByRole('cell', { name: CHART_SECTION_VALUE }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: analyticsOptOutCopy.optOut }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { level: 3, name: RULE_TITLE }),
    ).toBeVisible()
    // The title and subtitle come from the Regras Section itself
    await expect(
      page.getByRole('heading', { level: 2, name: 'Regras Gerais' }),
    ).toBeVisible()
    await expect(page.getByText('[Exemplo] Para todo mundo')).toBeVisible()
    // The test Page holds a Regras Privadas Section too: a visitor who is not
    // signed in gets nothing of it.
    await expect(
      page.getByRole('heading', { name: rulesSystemCopy.privateRulesTitle }),
    ).toHaveCount(0)
  })

  test('the Next Events Section renders the events it loads from the backend', async ({
    page,
  }) => {
    const sitePage = new SitePage(page)

    await sitePage.goto(TEST_PAGE_ADDRESS)

    // The Section renders only when events load, so an apply link proves the
    // backend-driven component works — without asserting any event's content.
    await expect(
      page.getByRole('link', { name: homepageCopy.nextEvents.apply }).first(),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: homepageCopy.nextEvents.learnMore }),
    ).toBeVisible()
  })

  test('a Page carries its SEO meta and canonical URL', async ({ page }) => {
    const sitePage = new SitePage(page)

    await sitePage.goto(TEST_PAGE_ADDRESS)

    await expect(sitePage.meta('description')).toHaveAttribute(
      'content',
      SEO_DESCRIPTION,
    )
    await expect(sitePage.metaProperty('og:description')).toHaveAttribute(
      'content',
      SEO_DESCRIPTION,
    )
    await expect(sitePage.metaProperty('og:url')).toHaveAttribute(
      'content',
      CANONICAL,
    )
    await expect(sitePage.canonical()).toHaveAttribute('href', CANONICAL)
    await expect(sitePage.meta('robots')).toHaveAttribute('content', 'noindex')
  })

  test('an address no Page has returns 404', async ({ page }) => {
    const sitePage = new SitePage(page)

    const response = await sitePage.goto('/sobre/ninguem')

    expect(response?.status()).toBe(404)
    await expect(sitePage.title).toHaveText(errorsCopy.boundary.notFoundTitle)
    await expect(page.getByText(errorsCopy.boundary.notFound)).toBeVisible()
  })

  test('a missing bundle under /assets returns 404', async ({ request }) => {
    const response = await request.get('/assets/nao-existe.js')

    expect(response.status()).toBe(404)
  })
})
