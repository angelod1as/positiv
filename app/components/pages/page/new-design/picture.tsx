import type { PageSection } from "~/business/cms/page.schema"
import { useOverlay } from "../overlay/overlay-context"
import { Block } from "./block"

type PictureProps = {
  content: Extract<PageSection, { _type: "imageSection" }>
}

// The Imagem Section under the new design: the image with the card's
// corners, the Editor's caption under it in the support size.
export const Picture = ({ content }: PictureProps) => {
  const { image, caption } = content
  const overlay = useOverlay()

  return (
    <Block>
      <figure className="flex flex-col gap-3">
        <img
          src={image.url}
          alt={image.alt}
          width={image.width}
          height={image.height}
          loading="lazy"
          className="h-auto max-w-full self-start rounded-card"
          data-sanity={overlay?.dataAttribute({
            type: "page",
            id: overlay.pageId,
            path: `sections[_key=="${content._key}"].image`,
          })}
        />
        {caption && (
          <figcaption className="max-w-prose text-support text-soft">
            {caption}
          </figcaption>
        )}
      </figure>
    </Block>
  )
}
