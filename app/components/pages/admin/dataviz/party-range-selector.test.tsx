import { describe, expect, it, vi } from 'vitest'
import { adminDatavizCopy } from '~/copy/admin/dataviz'
import { act, fireEvent, render, screen } from '~/test/test-utils'
import { indicesOfDays, partyDay, rangeIndices, rangeOfIndices } from './party-range'
import { PartyRangeSelector } from './party-range-selector'

const party = (title: string, date: string) => ({ title, emoji: '🎉', date, inscritos: 10 })

const parties = [
  party('Junho', '2025-06-21T22:00:00.000Z'),
  party('Julho', '2025-07-19T22:00:00.000Z'),
  party('Agosto', '2025-08-16T22:00:00.000Z'),
]

describe('rangeIndices', () => {
  it('marks the first and last party inside the range', () => {
    expect(
      rangeIndices(parties, {
        from: '2025-07-01T00:00:00.000Z',
        to: '2026-01-01T00:00:00.000Z',
      }),
    ).toEqual({ startIndex: 1, endIndex: 2 })
  })

  it('marks every party when the range holds them all', () => {
    expect(
      rangeIndices(parties, {
        from: '2025-06-21T00:00:00.000Z',
        to: '2026-01-01T00:00:00.000Z',
      }),
    ).toEqual({ startIndex: 0, endIndex: 2 })
  })
})

describe('rangeOfIndices', () => {
  it('runs from the first selected party to the last one', () => {
    expect(rangeOfIndices(parties, { startIndex: 0, endIndex: 1 })).toEqual({
      from: '2025-06-21T22:00:00.000Z',
      to: '2025-07-19T22:00:00.000Z',
    })
  })
})

describe('partyDay', () => {
  it('reads the party date as a São Paulo calendar day', () => {
    expect(partyDay('2025-06-22T01:30:00.000Z')).toBe('2025-06-21')
  })
})

describe('indicesOfDays', () => {
  it('snaps the days to the first and last party inside them', () => {
    expect(indicesOfDays(parties, { from: '2025-07-01', to: '2025-12-31' })).toEqual({
      startIndex: 1,
      endIndex: 2,
    })
  })

  it('counts the parties on the boundary days', () => {
    expect(indicesOfDays(parties, { from: '2025-06-21', to: '2025-07-19' })).toEqual({
      startIndex: 0,
      endIndex: 1,
    })
  })

  it('refuses a start after the end', () => {
    expect(indicesOfDays(parties, { from: '2025-08-01', to: '2025-07-01' })).toEqual({
      error: 'inverted',
    })
  })

  it('refuses days without any party', () => {
    expect(indicesOfDays(parties, { from: '2025-06-22', to: '2025-07-18' })).toEqual({
      error: 'empty',
    })
  })

  it('refuses an unfinished day', () => {
    expect(indicesOfDays(parties, { from: '', to: '2025-07-18' })).toEqual({ error: 'incomplete' })
  })
})

describe('PartyRangeSelector', () => {
  it('offers the selector when there is more than one party', () => {
    render(
      <PartyRangeSelector
        parties={parties}
        range={{ from: '2025-06-21T00:00:00.000Z', to: '2026-01-01T00:00:00.000Z' }}
        onRangeChange={() => {}}
      />,
    )

    expect(screen.getByText(adminDatavizCopy.eventRangeSelector.label)).toBeInTheDocument()
  })

  it('stays out of the way with a single party', () => {
    render(
      <PartyRangeSelector
        parties={parties.slice(0, 1)}
        range={{ from: '2025-06-21T00:00:00.000Z', to: '2026-01-01T00:00:00.000Z' }}
        onRangeChange={() => {}}
      />,
    )

    expect(
      screen.queryByText(adminDatavizCopy.eventRangeSelector.label),
    ).not.toBeInTheDocument()
  })

  it('updates the page once, after the choices settle', () => {
    vi.useFakeTimers()
    const onRangeChange = vi.fn()
    render(
      <PartyRangeSelector
        parties={parties}
        range={{ from: '2025-06-21T00:00:00.000Z', to: '2026-01-01T00:00:00.000Z' }}
        onRangeChange={onRangeChange}
      />,
    )

    fireEvent.change(screen.getByLabelText(adminDatavizCopy.eventRangeSelector.first), {
      target: { value: '1' },
    })
    fireEvent.change(screen.getByLabelText(adminDatavizCopy.eventRangeSelector.last), {
      target: { value: '1' },
    })
    act(() => vi.runAllTimers())
    vi.useRealTimers()

    expect(onRangeChange).toHaveBeenCalledTimes(1)
    expect(onRangeChange).toHaveBeenCalledWith({
      from: '2025-07-19T22:00:00.000Z',
      to: '2025-07-19T22:00:00.000Z',
    })
  })
})
