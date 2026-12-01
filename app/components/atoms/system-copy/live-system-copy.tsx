import { useEffect, useMemo } from "react"
import { useQuery } from "~/business/cms/live-loader"
import type { DraftSnapshotQuery } from "~/business/cms/live-loader.server"
import { resolveSystemCopy, type SystemCopy } from "~/business/cms/system-copy"
import type { SystemCopyPage } from "~/business/cms/system-copy-pages"

type LiveSystemCopyProps<Key extends string> = {
  page: SystemCopyPage<Key>
  query: Pick<DraftSnapshotQuery, "initial" | "query" | "params">
  onCopy: (copy: SystemCopy<Key>) => void
}

// Reports the live draft up and renders nothing, so the page keeps its tree
// and never remounts when this code loads.
export function LiveSystemCopy<Key extends string>({
  page,
  query,
  onCopy,
}: LiveSystemCopyProps<Key>) {
  const { data } = useQuery<unknown>(query.query, query.params, {
    initial: query.initial,
  })

  const copy = useMemo(
    () => resolveSystemCopy(page, data).copy as SystemCopy<Key>,
    [page, data],
  )

  useEffect(() => {
    onCopy(copy)
  }, [copy, onCopy])

  return null
}
