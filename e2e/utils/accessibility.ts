import AxeBuilder from '@axe-core/playwright'
import { type Page } from '@playwright/test'

// WCAG 2.2 level AA, every success criterion axe can check from A to AA.
export const WCAG_AA_TAGS = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa',
]

export type Viewport = 'desktop' | 'mobile'

export type KnownException = {
  route: string
  viewport: Viewport
  rule: string
}

export type AxeViolation = {
  id: string
  impact?: string | null
  help: string
  nodes: { target: unknown[]; failureSummary?: string }[]
}

// What runs inside a YouTube embed is YouTube's page, not ours to fix.
const THIRD_PARTY_FRAMES = 'iframe[src*="youtube"]'

export async function findViolations(page: Page): Promise<AxeViolation[]> {
  const results = await new AxeBuilder({ page })
    .withTags(WCAG_AA_TAGS)
    .exclude(THIRD_PARTY_FRAMES)
    .analyze()
  return results.violations
}

/**
 * Splits what a page violates into what is new and what the known exceptions
 * list no longer needs. Both must be empty for the check to pass: a new
 * violation breaks the build, and a fixed one has to leave the list, so the
 * list can only shrink.
 */
export function compareWithKnownExceptions({
  route,
  viewport,
  violatedRules,
  knownExceptions,
}: {
  route: string
  viewport: Viewport
  violatedRules: string[]
  knownExceptions: readonly KnownException[]
}): { newViolations: string[]; fixedExceptions: KnownException[] } {
  const forThisPage = knownExceptions.filter(
    (exception) => exception.route === route && exception.viewport === viewport,
  )
  const excused = new Set(forThisPage.map((exception) => exception.rule))
  const violated = new Set(violatedRules)

  return {
    newViolations: violatedRules.filter((rule) => !excused.has(rule)),
    fixedExceptions: forThisPage.filter((exception) => !violated.has(exception.rule)),
  }
}

export function describeViolations(violations: AxeViolation[]): string {
  return violations
    .map(
      (violation) =>
        `${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help}\n` +
        violation.nodes
          .map(
            (node) =>
              `  ${node.target.join(' ')}` +
              (node.failureSummary ? `\n    ${node.failureSummary.replace(/\n\s*/g, ' ')}` : ''),
          )
          .join('\n'),
    )
    .join('\n')
}
