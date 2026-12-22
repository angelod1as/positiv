import type { DatavizRange } from '~/business/reporting/dataviz/dataviz-range'

export type Party = { title: string; emoji: string; date: string; inscritos: number }
export type Indices = { startIndex: number; endIndex: number }

export function rangeIndices(parties: Party[], range: DatavizRange): Indices {
  const inside = parties
    .map((party, index) => ({ party, index }))
    .filter(({ party }) => party.date >= range.from && party.date <= range.to)
  const last = Math.max(parties.length - 1, 0)
  return {
    startIndex: inside[0]?.index ?? 0,
    endIndex: inside.at(-1)?.index ?? last,
  }
}

export function rangeOfIndices(parties: Party[], indices: Indices): DatavizRange {
  return {
    from: parties[indices.startIndex].date,
    to: parties[indices.endIndex].date,
  }
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })

export function partyDay(date: string): string {
  return dayFormat.format(new Date(date))
}

export type DaysError = 'incomplete' | 'inverted' | 'empty'

export function indicesOfDays(
  parties: Party[],
  days: { from: string; to: string },
): Indices | { error: DaysError } {
  if (!DAY.test(days.from) || !DAY.test(days.to)) return { error: 'incomplete' }
  if (days.from > days.to) return { error: 'inverted' }
  const inside = parties
    .map((party, index) => ({ day: partyDay(party.date), index }))
    .filter(({ day }) => day >= days.from && day <= days.to)
  const first = inside[0]
  const last = inside.at(-1)
  if (!first || !last) return { error: 'empty' }
  return { startIndex: first.index, endIndex: last.index }
}
