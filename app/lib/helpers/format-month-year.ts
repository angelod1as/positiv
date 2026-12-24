import { formatInTimeZone } from "date-fns-tz"
import { ptBR } from "date-fns/locale"

/** "mar. 2024": the month and year a date falls on in São Paulo. */
export function formatMonthYear(dateString: string): string {
  return formatInTimeZone(dateString, "America/Sao_Paulo", "MMM'.' yyyy", {
    locale: ptBR,
  })
}
