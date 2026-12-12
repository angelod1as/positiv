import { test, expect, errors } from '@playwright/test'

import { accessibilityKnownExceptions } from '../../fixtures/accessibility-known-exceptions'
import { testPageContent } from '../../fixtures/test-page-content'
import {
  compareWithKnownExceptions,
  describeViolations,
  findViolations,
  type Viewport,
} from '../../utils/accessibility'

// WEB-139: every pull request checks the main public routes against WCAG 2.2
// AA. A violation that is not a known exception fails the build, and a known
// exception that no longer happens has to leave the list, so it only shrinks.
const PUBLIC_ROUTES = [
  '/',
  testPageContent.address,
  '/entrar',
  '/entrar/esqueci',
  '/registrar',
  '/feedback',
  '/newsletter/unsubscribe',
  '/esta-pagina-nao-existe',
]

// The new design (WEB-138) is switched on per visitor with `?new_design=true`.
// Once the key is on main, add that query here to check both designs.
const DESIGN_KEY_QUERIES = ['']

const VIEWPORTS: Record<Viewport, { width: number; height: number }> = {
  desktop: { width: 1280, height: 720 },
  mobile: { width: 390, height: 844 },
}

for (const [viewport, size] of Object.entries(VIEWPORTS) as [Viewport, (typeof VIEWPORTS)[Viewport]][]) {
  test.describe(`Accessibility, WCAG 2.2 AA, ${viewport}`, () => {
    test.use({ viewport: size })

    for (const query of DESIGN_KEY_QUERIES) {
      for (const path of PUBLIC_ROUTES) {
        const route = `${path}${query}`

        test(`${route} has no accessibility violation beyond the known exceptions`, async ({
          page,
        }) => {
          await page.goto(route)
          // Some pages never let the network go idle (/registrar, /feedback),
          // so idle is a short wait that may not come, never a condition.
          await page
            .waitForLoadState('networkidle', { timeout: 5000 })
            .catch((error: unknown) => {
              if (!(error instanceof errors.TimeoutError)) throw error
            })

          const violations = await findViolations(page)
          const { newViolations, fixedExceptions } = compareWithKnownExceptions({
            route,
            viewport,
            violatedRules: violations.map((violation) => violation.id),
            knownExceptions: accessibilityKnownExceptions,
          })

          expect(
            newViolations,
            describeViolations(
              violations.filter((violation) => newViolations.includes(violation.id)),
            ),
          ).toEqual([])
          expect(
            fixedExceptions,
            'These known exceptions no longer happen: remove them from e2e/fixtures/accessibility-known-exceptions.ts',
          ).toEqual([])
        })
      }
    }
  })
}
