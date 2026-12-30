import { formatInTimeZone } from "date-fns-tz"
import { ptBR } from "date-fns/locale"
import { sharedCopy } from "~/copy/shared"

const TIME_ZONE = "America/Sao_Paulo"

// Define the type for length options
type DateLengthOption = "long" | "short" | "numeric"

export function formatDateTime(
  dateString: string | null | undefined,
  lengthOption: DateLengthOption = "long",
): {
  full: string | undefined
  date: string | undefined
  time: string | undefined
} {
  if (!dateString) return { full: undefined, date: undefined, time: undefined }

  const timeZone = TIME_ZONE

  let datePattern: string
  const minutes = formatInTimeZone(dateString, timeZone, "mm")
  const timePattern = minutes === "00" ? "HH'h'" : "HH'h'mm"

  switch (lengthOption) {
    case "numeric":
      datePattern = "dd/MM/yy"
      break
    case "short":
      datePattern = "dd MMM. yy"
      break
    case "long":
    default:
      datePattern = "dd 'de' MMMM 'de' yyyy"
      break
  }

  const formattedDate = formatInTimeZone(dateString, timeZone, datePattern, {
    locale: ptBR,
  })
  const formattedTime = formatInTimeZone(dateString, timeZone, timePattern, {
    locale: ptBR,
  })
  const fullDateTime = sharedCopy.dateTime.full(formattedDate, formattedTime)

  return {
    full: fullDateTime,
    date: formattedDate,
    time: formattedTime,
  }
}

/** The day and the short month apart, as an event's date piece shows them. */
export function formatDayAndMonth(dateString: string) {
  const format = (pattern: string) =>
    formatInTimeZone(dateString, TIME_ZONE, pattern, { locale: ptBR })

  return { day: format("dd"), month: format("MMM") }
}
