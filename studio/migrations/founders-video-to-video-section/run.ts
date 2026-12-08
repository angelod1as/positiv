import { parseArgs } from "node:util"

import { moveFoundersVideo, type Section } from "./transform"

type PageDocument = { _id: string; _rev: string; sections: Section[] | null }

export type Store = {
  // Every Page document, published, draft and release version alike.
  pages(): Promise<PageDocument[]>
  // Writes the sections only while the Page is still at this revision, so an
  // Editor's change made since the read is never overwritten. Says whether it
  // wrote.
  write(id: string, rev: string, sections: Section[]): Promise<boolean>
}

const usage = "Usage: --dataset <name> [--no-dry-run]"

// The video of Quem faz a Positiv moves to a Vídeo Section right after it. A
// Page whose Quem faz a Positiv holds no video is left alone, so a second run
// changes nothing.
export async function run(
  args: string[],
  connect: (dataset: string) => Store,
) {
  const { values } = parseArgs({
    args,
    options: {
      dataset: { type: "string" },
      "no-dry-run": { type: "boolean", default: false },
    },
  })

  if (!values.dataset) {
    throw new Error(`Pass the dataset explicitly with --dataset. ${usage}`)
  }

  const store = connect(values.dataset)
  const dryRun = !values["no-dry-run"]
  const moved: { id: string; sections: Section[] }[] = []
  const skipped: string[] = []

  for (const { _id, _rev, sections } of await store.pages()) {
    const migrated = moveFoundersVideo(sections ?? [])
    if (!migrated) continue

    if (dryRun || (await store.write(_id, _rev, migrated))) {
      moved.push({ id: _id, sections: migrated })
    } else {
      skipped.push(_id)
    }
  }

  return { dryRun, moved, skipped }
}
