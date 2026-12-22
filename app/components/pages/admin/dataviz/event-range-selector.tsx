import { useEffect, useId, useRef, useState } from "react"
import { Label } from "~/components/ui/label"
import { Input } from "~/components/ui/input"
import { adminDatavizCopy } from "~/copy/admin/dataviz"
import { type Indices, indicesOfDays, type Party, partyDay } from "./party-range"

const copy = adminDatavizCopy.eventRangeSelector

const selectClassName =
  "h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm shadow-xs"

function displayDay(party: Party): string {
  const [year, month, day] = partyDay(party.date).split("-")
  return `${day}/${month}/${year}`
}

function partyName(party: Party): string {
  return `${party.emoji} ${party.title}`
}

interface EventRangeSelectorProps {
  parties: Party[]
  startIndex: number
  endIndex: number
  onChange: (range: Indices) => void
}

export function EventRangeSelector({
  parties,
  startIndex,
  endIndex,
  onChange,
}: EventRangeSelectorProps) {
  const id = useId()
  const first = parties[startIndex]
  const last = parties[endIndex]
  const [days, setDays] = useState({ from: "", to: "" })
  const [error, setError] = useState<string | null>(null)
  const typing = useRef(false)

  const showChosenDays = () => {
    setDays({
      from: first ? partyDay(first.date) : "",
      to: last ? partyDay(last.date) : "",
    })
    setError(null)
  }

  // Snapping the date the person is still typing would fight their keystrokes,
  // so the dates follow the chosen parties only once the field is left.
  useEffect(() => {
    if (!typing.current) showChosenDays()
  }, [first, last])

  if (parties.length <= 1 || !first || !last) return null

  const onDayChange = (key: "from" | "to", value: string) => {
    const next = { ...days, [key]: value }
    setDays(next)
    const result = indicesOfDays(parties, next)
    if ("error" in result) {
      setError(result.error === "incomplete" ? null : copy[result.error])
      return
    }
    setError(null)
    onChange(result)
  }

  const onDayBlur = () => {
    typing.current = false
    if (error === null) showChosenDays()
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-3 text-sm text-muted-foreground">{copy.label}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-first`}>{copy.first}</Label>
            <select
              id={`${id}-first`}
              value={startIndex}
              onChange={(event) => onChange({ startIndex: Number(event.target.value), endIndex })}
              className={selectClassName}
            >
              {parties.map((party, index) => (
                <option key={index} value={index} disabled={index > endIndex}>
                  {copy.option(partyName(party), displayDay(party))}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-from`}>{copy.from}</Label>
            <Input
              id={`${id}-from`}
              type="date"
              value={days.from}
              min={partyDay(parties[0].date)}
              max={partyDay(parties[parties.length - 1].date)}
              aria-invalid={error !== null}
              aria-describedby={`${id}-status`}
              onFocus={() => {
                typing.current = true
              }}
              onBlur={onDayBlur}
              onChange={(event) => onDayChange("from", event.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-last`}>{copy.last}</Label>
            <select
              id={`${id}-last`}
              value={endIndex}
              onChange={(event) => onChange({ startIndex, endIndex: Number(event.target.value) })}
              className={selectClassName}
            >
              {parties.map((party, index) => (
                <option key={index} value={index} disabled={index < startIndex}>
                  {copy.option(partyName(party), displayDay(party))}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-to`}>{copy.to}</Label>
            <Input
              id={`${id}-to`}
              type="date"
              value={days.to}
              min={partyDay(parties[0].date)}
              max={partyDay(parties[parties.length - 1].date)}
              aria-invalid={error !== null}
              aria-describedby={`${id}-status`}
              onFocus={() => {
                typing.current = true
              }}
              onBlur={onDayBlur}
              onChange={(event) => onDayChange("to", event.target.value)}
            />
          </div>
        </div>
      </div>
      {error ? (
        <p id={`${id}-status`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        <p id={`${id}-status`} className="text-sm text-muted-foreground">
          {copy.summary(
            endIndex - startIndex + 1,
            `${partyName(first)} (${displayDay(first)})`,
            `${partyName(last)} (${displayDay(last)})`,
          )}
        </p>
      )}
    </fieldset>
  )
}
