import { lazy, Suspense } from "react"
import type { DraftSnapshotQuery } from "~/business/cms/live-loader.server"
import type { SystemCopy } from "~/business/cms/system-copy"
import type { SystemCopyPage } from "~/business/cms/system-copy-pages"

// Lazy so the live-mode runtime never reaches a visitor's bundle.
const LiveSystemCopy = lazy(() =>
  import("./live-system-copy").then((module) => ({
    default: module.LiveSystemCopy,
  })),
)

type LiveSystemCopySlotProps<Key extends string> = {
  page: SystemCopyPage<Key>
  query: DraftSnapshotQuery
  onCopy: (copy: SystemCopy<Key>) => void
}

export function LiveSystemCopySlot<Key extends string>(
  props: LiveSystemCopySlotProps<Key>,
) {
  return (
    <Suspense fallback={null}>
      <LiveSystemCopy {...(props as LiveSystemCopySlotProps<string>)} />
    </Suspense>
  )
}
