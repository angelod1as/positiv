import { describe, expect, it, vi } from 'vitest'
import { adminDatavizCopy } from '~/copy/admin/dataviz'
import { fireEvent, render, screen } from '~/test/test-utils'
import { EventRangeSelector } from './event-range-selector'

const copy = adminDatavizCopy.eventRangeSelector

const party = (title: string, date: string) => ({ title, emoji: '🎉', date, inscritos: 10 })

const parties = [
  party('Junho', '2025-06-21T22:00:00.000Z'),
  party('Julho', '2025-07-19T22:00:00.000Z'),
  party('Agosto', '2025-08-16T22:00:00.000Z'),
  party('Setembro', '2025-09-20T22:00:00.000Z'),
]

function renderSelector(onChange = vi.fn(), startIndex = 1, endIndex = 2) {
  render(
    <EventRangeSelector
      parties={parties}
      startIndex={startIndex}
      endIndex={endIndex}
      onChange={onChange}
    />,
  )
  return onChange
}

describe('EventRangeSelector', () => {
  it('returns nothing without at least two parties', () => {
    const { container } = render(
      <EventRangeSelector
        parties={parties.slice(0, 1)}
        startIndex={0}
        endIndex={0}
        onChange={vi.fn()}
      />,
    )

    expect(container.innerHTML).toBe('')
  })

  it('shows the chosen first and last party with their dates', () => {
    renderSelector()

    expect(screen.getByLabelText(copy.first)).toHaveValue('1')
    expect(screen.getByLabelText(copy.last)).toHaveValue('2')
    expect(screen.getByLabelText(copy.from)).toHaveValue('2025-07-19')
    expect(screen.getByLabelText(copy.to)).toHaveValue('2025-08-16')
  })

  it('sums up how many parties the range holds', () => {
    renderSelector()

    expect(
      screen.getByText(copy.summary(2, '🎉 Julho (19/07/2025)', '🎉 Agosto (16/08/2025)')),
    ).toBeInTheDocument()
  })

  it('names each party with its date in the options', () => {
    renderSelector()

    expect(
      screen.getAllByRole('option', { name: '🎉 Junho · 21/06/2025' }),
    ).toHaveLength(2)
  })

  it('keeps the last party from coming before the first', () => {
    renderSelector()

    expect(screen.getAllByRole('option', { name: '🎉 Junho · 21/06/2025' })[1]).toBeDisabled()
    expect(screen.getAllByRole('option', { name: '🎉 Setembro · 20/09/2025' })[0]).toBeDisabled()
  })

  it('reports a new first party', () => {
    const onChange = renderSelector()

    fireEvent.change(screen.getByLabelText(copy.first), { target: { value: '0' } })

    expect(onChange).toHaveBeenCalledWith({ startIndex: 0, endIndex: 2 })
  })

  it('reports a new last party', () => {
    const onChange = renderSelector()

    fireEvent.change(screen.getByLabelText(copy.last), { target: { value: '3' } })

    expect(onChange).toHaveBeenCalledWith({ startIndex: 1, endIndex: 3 })
  })

  it('snaps typed dates to the parties inside them', () => {
    const onChange = renderSelector()

    fireEvent.change(screen.getByLabelText(copy.from), { target: { value: '2025-06-01' } })

    expect(onChange).toHaveBeenCalledWith({ startIndex: 0, endIndex: 2 })
  })

  it('warns about a start date after the end date', () => {
    const onChange = renderSelector()

    fireEvent.change(screen.getByLabelText(copy.from), { target: { value: '2025-09-01' } })

    expect(screen.getByRole('alert')).toHaveTextContent(copy.inverted)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('warns about dates without parties', () => {
    const onChange = renderSelector()

    fireEvent.change(screen.getByLabelText(copy.to), { target: { value: '2025-07-20' } })
    fireEvent.change(screen.getByLabelText(copy.from), { target: { value: '2025-07-20' } })

    expect(screen.getByRole('alert')).toHaveTextContent(copy.empty)
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('leaves a date alone while it is typed, then snaps it on leaving the field', () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <EventRangeSelector parties={parties} startIndex={1} endIndex={2} onChange={onChange} />,
    )
    const from = screen.getByLabelText(copy.from)

    fireEvent.focus(from)
    fireEvent.change(from, { target: { value: '2025-06-01' } })
    rerender(
      <EventRangeSelector parties={parties} startIndex={0} endIndex={2} onChange={onChange} />,
    )
    expect(from).toHaveValue('2025-06-01')

    fireEvent.blur(from)
    expect(from).toHaveValue('2025-06-21')
  })

  it('keeps a refused date and its warning on leaving the field', () => {
    renderSelector()
    const from = screen.getByLabelText(copy.from)

    fireEvent.focus(from)
    fireEvent.change(from, { target: { value: '2025-09-01' } })
    fireEvent.blur(from)

    expect(from).toHaveValue('2025-09-01')
    expect(screen.getByRole('alert')).toHaveTextContent(copy.inverted)
  })

  it('brings back the chosen date when a cleared field is left', () => {
    renderSelector()
    const from = screen.getByLabelText(copy.from)

    fireEvent.focus(from)
    fireEvent.change(from, { target: { value: '' } })
    fireEvent.blur(from)

    expect(from).toHaveValue('2025-07-19')
  })

  it('ties the date fields to the line that explains the range', () => {
    renderSelector()

    expect(screen.getByLabelText(copy.from)).toHaveAccessibleDescription(
      copy.summary(2, '🎉 Julho (19/07/2025)', '🎉 Agosto (16/08/2025)'),
    )
  })
})
