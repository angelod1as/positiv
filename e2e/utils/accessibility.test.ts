import { describe, expect, it } from 'vitest'

import { compareWithKnownExceptions } from './accessibility'

const exception = { route: '/entrar', viewport: 'desktop', rule: 'color-contrast' } as const

describe('compareWithKnownExceptions', () => {
  it('reports nothing when the page has no violations and no exceptions', () => {
    expect(
      compareWithKnownExceptions({
        route: '/entrar',
        viewport: 'desktop',
        violatedRules: [],
        knownExceptions: [],
      }),
    ).toEqual({ newViolations: [], fixedExceptions: [] })
  })

  it('reports a violated rule that has no known exception as new', () => {
    expect(
      compareWithKnownExceptions({
        route: '/entrar',
        viewport: 'desktop',
        violatedRules: ['image-alt'],
        knownExceptions: [exception],
      }),
    ).toEqual({ newViolations: ['image-alt'], fixedExceptions: [exception] })
  })

  it('accepts a violated rule listed as a known exception for the same route and viewport', () => {
    expect(
      compareWithKnownExceptions({
        route: '/entrar',
        viewport: 'desktop',
        violatedRules: ['color-contrast'],
        knownExceptions: [exception],
      }),
    ).toEqual({ newViolations: [], fixedExceptions: [] })
  })

  it('does not let an exception for one viewport cover another', () => {
    expect(
      compareWithKnownExceptions({
        route: '/entrar',
        viewport: 'mobile',
        violatedRules: ['color-contrast'],
        knownExceptions: [exception],
      }),
    ).toEqual({ newViolations: ['color-contrast'], fixedExceptions: [] })
  })

  it('does not let an exception for one route cover another', () => {
    expect(
      compareWithKnownExceptions({
        route: '/registrar',
        viewport: 'desktop',
        violatedRules: ['color-contrast'],
        knownExceptions: [exception],
      }),
    ).toEqual({ newViolations: ['color-contrast'], fixedExceptions: [] })
  })

  it('reports an exception the page no longer violates as fixed, so the list only shrinks', () => {
    expect(
      compareWithKnownExceptions({
        route: '/entrar',
        viewport: 'desktop',
        violatedRules: [],
        knownExceptions: [exception],
      }),
    ).toEqual({ newViolations: [], fixedExceptions: [exception] })
  })
})
