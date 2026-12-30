import { stegaClean } from "@sanity/client/stega"
import type { PageSection } from "~/business/cms/page.schema"
import { youtubeEmbedUrl } from "~/lib/helpers/youtube-embed-url"
import { useOverlay } from "../overlay/overlay-context"
import { Block } from "./block"

type VideoProps = {
  content: Extract<PageSection, { _type: "videoSection" }>
}

// The Vídeo Section under the new design: the title on the start of the
// column, the video in a horizontal frame with the card's corners. The link
// is cleaned of the preview's hidden characters before it becomes an address.
export const Video = ({ content }: VideoProps) => {
  const { title, videoUrl, videoTitle } = content
  const overlay = useOverlay()
  const videoSrc = youtubeEmbedUrl(stegaClean(videoUrl))

  return (
    <Block title={title}>
      {videoSrc && (
        <div
          className="aspect-video w-full max-w-4xl"
          data-sanity={overlay?.dataAttribute({
            type: "page",
            id: overlay.pageId,
            path: `sections[_key=="${content._key}"].videoUrl`,
          })}
        >
          <iframe
            className="h-full w-full rounded-card"
            src={videoSrc}
            title={videoTitle}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen={true}
          />
        </div>
      )}
    </Block>
  )
}
