import { useEffect, useRef, useState } from 'react'
import type { DatavizRange } from '~/business/reporting/dataviz/dataviz-range'
import { EventRangeSelector } from './event-range-selector'
import { type Indices, type Party, rangeIndices, rangeOfIndices } from './party-range'

const COMMIT_DELAY_MS = 400

type PartyRangeSelectorProps = {
  parties: Party[]
  range: DatavizRange
  onRangeChange: (range: DatavizRange) => void
}

export function PartyRangeSelector({ parties, range, onRangeChange }: PartyRangeSelectorProps) {
  const [indices, setIndices] = useState(() => rangeIndices(parties, range))
  const commit = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => setIndices(rangeIndices(parties, range)), [parties, range])
  useEffect(() => () => clearTimeout(commit.current), [])

  const onChange = (next: Indices) => {
    setIndices(next)
    clearTimeout(commit.current)
    commit.current = setTimeout(() => onRangeChange(rangeOfIndices(parties, next)), COMMIT_DELAY_MS)
  }

  return (
    <EventRangeSelector
      parties={parties}
      startIndex={indices.startIndex}
      endIndex={indices.endIndex}
      onChange={onChange}
    />
  )
}
