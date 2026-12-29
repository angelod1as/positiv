import { type RefObject, useEffect, useRef } from "react"
import type { PageContent } from "~/business/cms/content.schema"
import { RichText } from "~/components/atoms/rich-text/rich-text"

// Where the light rests (as in app.css's @property) and how far down the
// scroll carries it once the cover has scrolled out of view.
const LIGHT_START_Y = 30
const LIGHT_SCROLL_TRAVEL = 50

const percent = (part: number, whole: number) =>
  `${Math.round((part / whole) * 100)}%`

// Moves the cover's light through --light-x and --light-y, straight on the
// element so a pointer move never re-renders React. Someone who asked for
// reduced motion gets the light standing still.
function useCoverLight(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const cover = ref.current
    if (
      !cover ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return
    }

    const onPointerMove = (event: PointerEvent) => {
      const box = cover.getBoundingClientRect()
      cover.style.setProperty(
        "--light-x",
        percent(event.clientX - box.left, box.width),
      )
      cover.style.setProperty(
        "--light-y",
        percent(event.clientY - box.top, box.height),
      )
    }

    const onScroll = () => {
      const box = cover.getBoundingClientRect()
      const scrolledPast = Math.min(Math.max(-box.top / box.height, 0), 1)
      cover.style.setProperty(
        "--light-y",
        `${LIGHT_START_Y + Math.round(scrolledPast * LIGHT_SCROLL_TRAVEL)}%`,
      )
    }

    cover.addEventListener("pointermove", onPointerMove)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      cover.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("scroll", onScroll)
    }
  }, [ref])
}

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
