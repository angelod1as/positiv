// Any {{...}} token, not just \w+ ones, so a malformed or Handlebars-ish token
// like {{ nome-completo }}, {{#if x}} or {{}} is caught and rejected rather
// than slipping through as literal braces an Editor would publish.
const variablePattern = /\{\{([^{}]*)\}\}/g

export function unknownVariables(
  template: string,
  whitelist: readonly string[],
): string[] {
  const unknown = new Set<string>()
  for (const match of template.matchAll(variablePattern)) {
    const name = match[1].trim()
    if (!whitelist.includes(name)) unknown.add(name)
  }
  return [...unknown]
}

export function renderTemplate(
  template: string,
  values: Record<string, string>,
  whitelist: readonly string[],
): string {
  const unknown = unknownVariables(template, whitelist)
  if (unknown.length > 0) {
    throw new Error(
      `The template uses unknown variables: ${unknown
        .map((name) => `{{${name}}}`)
        .join(", ")}`,
    )
  }

  return template.replace(variablePattern, (_match, raw: string) => {
    const name = raw.trim()
    // The token is in the whitelist (checked above), so a missing value is a
    // caller bug, not editor content. Fail loudly rather than substitute the
    // string "undefined" — this renderer is shared across messages and emails.
    if (!Object.hasOwn(values, name)) {
      throw new Error(`The template has no value for {{${name}}}`)
    }
    return values[name]
  })
}

type SpanBlock = { readonly children?: readonly { readonly text?: string }[] }

// A token whose braces sit in different spans — part of it bold, say — reads
// fine once the spans are joined but cannot be filled span by span.
export function splitVariables(blocks: readonly SpanBlock[]): string[] {
  const split = new Set<string>()
  for (const block of blocks) {
    const spans = (block.children ?? []).map((span) => span.text ?? "")
    let offset = 0
    const inside = new Set<number>()
    for (const text of spans) {
      for (const match of text.matchAll(variablePattern)) {
        inside.add(offset + match.index)
      }
      offset += text.length
    }
    for (const match of spans.join("").matchAll(variablePattern)) {
      if (!inside.has(match.index)) split.add(match[1].trim())
    }
  }
  return [...split]
}
