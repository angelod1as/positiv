// The types say string, but pg hands timestamps back as Date objects.
export const timestampToIso = (value: string | Date | null) =>
  value === null ? null : new Date(value).toISOString()
