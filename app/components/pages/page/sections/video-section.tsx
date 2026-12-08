import { stegaClean } from "@sanity/client/stega"
import type { PageSection } from "~/business/cms/page.schema"
import { youtubeEmbedUrl } from "~/lib/helpers/youtube-embed-url"
import { useOverlay } from "../overlay/overlay-context"
import { SectionTitle } from "./section-title"

type VideoSectionProps = {
  content: Extract<PageSection, { _type: "videoSection" }>
}

export const VideoSection = ({ content }: VideoSectionProps) => {
  const { title, videoUrl, videoTitle } = content
  const overlay = useOverlay()
  const videoSrc = youtubeEmbedUrl(stegaClean(videoUrl))

  return (
    <section className="w-full px-4 py-8 md:px-6">
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-8">
        {title && <SectionTitle>{title}</SectionTitle>}
        {videoSrc && (
          // Always a horizontal frame: a vertical Short plays inside it, with
          // bars on its sides, on a phone as on a desktop.
          <div
            className="aspect-video w-full"
            data-sanity={overlay?.dataAttribute({
              type: "page",
              id: overlay.pageId,
              path: `sections[_key=="${content._key}"].videoUrl`,
            })}
          >
            <iframe
              className="h-full w-full rounded-lg"
              src={videoSrc}
              title={videoTitle}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen={true}
            />
          </div>
        )}
      </div>
    </section>
  )
}
