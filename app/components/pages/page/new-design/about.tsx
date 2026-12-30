import type { PageContent } from "~/business/cms/content.schema"
import { RichText } from "~/components/atoms/rich-text/rich-text"
import { Block } from "./block"

type AboutProps = {
  content: PageContent["about"]
}

// The Sobre Section under the new design: its three points one under the
// other, each heading beside its text from a tablet up, with no icon.
export const About = ({ content }: AboutProps) => (
  <Block title={content.title}>
    <ul className="flex flex-col">
      {content.cards.map((card) => (
        <li
          key={card._key}
          className="grid gap-3 border-t border-line py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-8"
        >
          <h3>{card.title}</h3>
          <div className="flex flex-col gap-4">
            <RichText value={card.body} />
          </div>
        </li>
      ))}
    </ul>
  </Block>
)
