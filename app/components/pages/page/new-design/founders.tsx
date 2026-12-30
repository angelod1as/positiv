import { stegaClean } from "@sanity/client/stega"
import Instagram from "~/assets/social/instagram.svg"
import type { PageContent } from "~/business/cms/content.schema"
import { RichText } from "~/components/atoms/rich-text/rich-text"
import { homepageCopy } from "~/copy/homepage"
import { useOverlay } from "../overlay/overlay-context"
import { Block } from "./block"

const { founders } = homepageCopy

type FoundersProps = {
  content: PageContent["founders"]
}

type Person = PageContent["founders"]["people"][number]

const Founder = ({ person }: { person: Person }) => {
  const overlay = useOverlay()
  const target = (path: string) =>
    overlay?.dataAttribute({ type: "person", id: person._id, path })

  return (
    <li className="flex flex-col gap-4 pl-0">
      <img
        src={person.photo.url}
        alt={person.photo.alt}
        width={person.photo.width}
        height={person.photo.height}
        className="size-40 rounded-card object-cover"
        data-sanity={target("photo")}
      />
      <div className="flex flex-col">
        <h3>{person.name}</h3>
        <p className="text-support text-soft">
          {founders.pronounsLabel(person.pronouns)}
        </p>
      </div>
      <div className="flex max-w-prose flex-col gap-4 [&_:is(p,li)_a]:font-bold">
        <RichText value={person.bio} />
      </div>
      {/* The handle is the link's name; the preview's hidden characters stay
          in the text, for click-to-edit, and out of the address. */}
      <a
        href={`https://instagram.com/${stegaClean(person.instagram)}`}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-11 items-center gap-2 self-start font-bold underline"
        data-sanity={target("instagram")}
      >
        {/* A mask, so the icon takes the text color in both themes. */}
        <span
          aria-hidden
          className="size-5 shrink-0 bg-current"
          style={{ mask: `url("${Instagram}") center / contain no-repeat` }}
        />
        <span>{founders.instagramHandle(person.instagram)}</span>
      </a>
    </li>
  )
}

// The Fundadores Section under the new design: each person's photo with the
// card's corners, never a round avatar, the name, pronouns, bio and the
// Instagram by its handle.
export const Founders = ({ content }: FoundersProps) => (
  <Block title={content.title}>
    <ul className="grid list-none gap-12 pl-0 md:grid-cols-2">
      {content.people.map((person) => (
        <Founder key={person._id} person={person} />
      ))}
    </ul>
  </Block>
)
