import { getCliClient } from "sanity/cli"

import { run } from "./run"

const separator = process.argv.indexOf("--")

const { dryRun, moved, skipped } = await run(
  process.argv.slice(separator === -1 ? 2 : separator + 1),
  (dataset) => {
    // raw: drafts and release versions too, each its own document.
    const client = getCliClient({ apiVersion: "2026-09-24" }).withConfig({
      dataset,
      useCdn: false,
      perspective: "raw",
    })
    return {
      pages: () =>
        client.fetch(
          `*[_type == "page" && count(sections[_type == "founders" && (defined(videoUrl) || defined(videoTitle))]) > 0]{ _id, _rev, sections }`,
        ),
      write: async (id, rev, sections) => {
        try {
          await client.patch(id).ifRevisionId(rev).set({ sections }).commit()
          return true
        } catch (error) {
          // 409: an Editor saved the Page since the read; run again to retry.
          if ((error as { statusCode?: number }).statusCode === 409) return false
          throw error
        }
      },
    }
  },
)

console.log(JSON.stringify(moved, null, 2))
if (skipped.length > 0) {
  process.exitCode = 1
  console.log(
    `Changed since the read, left alone: ${skipped.join(", ")}. Run again to move them.`,
  )
}
console.log(
  moved.length === 0
    ? "Nothing to move: no Quem faz a Positiv holds a video."
    : dryRun
      ? "Dry run: nothing was written. Add --no-dry-run to move the video."
      : `Moved the video into a Vídeo block on: ${moved.map(({ id }) => id).join(", ")}.`,
)
