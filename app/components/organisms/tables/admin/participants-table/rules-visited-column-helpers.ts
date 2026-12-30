import { adminPropMapsCopy } from "~/copy/admin/prop-maps"

// WEB-179: the "Viu as regras" column holds a date, but the team filters it as
// yes or no: who opened the party's rules link, and who has not yet.
export const rulesVisitedFilterValue = (
  row: { rules_visited_at?: string | null } | null | undefined,
): string => (row?.rules_visited_at ? "true" : "false")

export const rulesVisitedOptions = Object.entries(
  adminPropMapsCopy.rulesVisited,
).map(([value, name]) => ({ value, name, label: name }))
