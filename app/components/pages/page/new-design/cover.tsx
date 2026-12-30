import { useRef } from "react"
import type { PageContent } from "~/business/cms/content.schema"
import { RichText } from "~/components/atoms/rich-text/rich-text"
import { useCoverLight } from "./use-cover-light"

type CoverProps = {
  content: PageContent["hero"]
}

// The homepage's cover under the new design: the whole texture, white
// lowercase text and the only light effect on the site.
export const Cover = ({ content }: CoverProps) => {
  const ref = useRef<HTMLDivElement>(null)
  useCoverLight(ref)

  return (
    <section className="bg-bg px-4 pt-4 md:px-6 md:pt-6">
      <div
        ref={ref}
        data-testid="cover"
        className="relative isolate mx-auto flex min-h-[28rem] max-w-6xl flex-col justify-end gap-6 overflow-hidden rounded-cover bg-malha-dim px-6 py-12 text-white md:min-h-[34rem] md:px-12 md:py-16"
      >
        <div
          aria-hidden
          className="cover-light pointer-events-none absolute inset-0 -z-10"
        />
        <h1 className="max-w-4xl text-cover lowercase">{content.title}</h1>
        <p className="max-w-2xl text-card-title">
          <RichText value={content.subtitle} inline />
        </p>
      </div>
    </section>
  )
}
