import { type RefObject, useEffect, useRef } from "react"
import type { PageContent } from "~/business/cms/content.schema"
import { RichText } from "~/components/atoms/rich-text/rich-text"

// How far down the scroll carries the light once the cover has scrolled out
// of view.
const LIGHT_SCROLL_TRAVEL = 50

// A zero-sized box (hidden, or before layout) counts as 1px, never NaN.
const percent = (part: number, whole: number) =>
  `${Math.round((part / Math.max(whole, 1)) * 100)}%`

// Moves the cover's light through --light-x and --light-y (the pointer) and
// --light-shift (the scroll), straight on the element so a pointer move never
// re-renders React. Someone who asked for reduced motion gets no listeners;
// app.css holds the light still should the setting change later.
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

    // Measured once a frame at most: reading the box forces layout.
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        const box = cover.getBoundingClientRect()
        const height = Math.max(box.height, 1)
        const scrolledPast = Math.min(Math.max(-box.top / height, 0), 1)
        cover.style.setProperty(
          "--light-shift",
          `${Math.round(scrolledPast * LIGHT_SCROLL_TRAVEL)}%`,
        )
      })
    }

    cover.addEventListener("pointermove", onPointerMove)
    window.addEventListener("scroll", onScroll, { passive: true })
    // A reload or a back navigation can open the page already scrolled.
    onScroll()
    return () => {
      cover.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(frame)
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
