/**
 * A short hash of what a form asks, for scoping a kept draft: a draft kept
 * against other questions, or other wording, would save answers to
 * questions the person was never asked.
 */
export function fingerprint(value: unknown): string {
  let hash = 5381
  for (const char of JSON.stringify(value)) {
    hash = ((hash << 5) + hash + char.charCodeAt(0)) | 0
  }
  return (hash >>> 0).toString(36)
}
