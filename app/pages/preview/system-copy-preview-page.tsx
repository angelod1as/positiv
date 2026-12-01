import { Link } from "react-router"
import { SYSTEM_COPY_PAGES } from "~/business/cms/system-copy-pages"
import {
  assertSystemCopyPreview,
  systemCopyPageBySlug,
} from "~/business/cms/system-copy-preview.server"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { systemCopyPreviewCopy as copy } from "~/copy/preview"
import { createMetaArray } from "~/lib/helpers/meta"
import paths from "~/lib/paths"
import type { Route } from "./+types/system-copy-preview-page"

const {
  preview: { LIKERT_ANSWER_PREVIEW },
} = paths

const SCREENS: Record<string, { label: string; to: string }[]> = {
  likert: [{ label: copy.answerScreen, to: LIKERT_ANSWER_PREVIEW }],
}

export function meta({ loaderData }: Route.MetaArgs) {
  const page = SYSTEM_COPY_PAGES.find(({ slug }) => slug === loaderData?.slug)
  return [
    ...createMetaArray(copy.title(page?.title ?? "")),
    { name: "robots", content: "noindex" },
  ]
}

export async function loader({ request, params }: Route.LoaderArgs) {
  await assertSystemCopyPreview(request)
  const page = systemCopyPageBySlug(params.slug)

  return {
    slug: page.slug,
    systemCopy: await loadSystemCopy(page, request),
  }
}

const SystemCopyPreviewPage = ({ loaderData }: Route.ComponentProps) => {
  const page =
    SYSTEM_COPY_PAGES.find(({ slug }) => slug === loaderData.slug) ??
    SYSTEM_COPY_PAGES[0]
  const { copy: text, live } = useSystemCopy(page, loaderData.systemCopy)

  return (
    <>
      {live}
      <h1>{copy.title(page.title)}</h1>
      <p className="text-muted-foreground">{copy.intro}</p>

      <ul className="flex flex-wrap gap-4">
        {(SCREENS[page.slug] ?? []).map(({ label, to }) => (
          <li key={to}>
            <Link to={to} className="underline">
              {label}
            </Link>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-8">
        {Object.entries(page.fields).map(([key, field]) => (
          <section key={key} className="flex flex-col gap-2">
            <h2 className="text-lg">{field.title}</h2>
            <p className="text-sm text-muted-foreground">{field.description}</p>
            <div className="rounded-md border p-4">
              <SystemCopy value={text[key]} />
            </div>
          </section>
        ))}
      </div>
    </>
  )
}

export default SystemCopyPreviewPage
