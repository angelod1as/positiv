import type { PageContent } from "~/business/cms/content.schema"
import { Block } from "./block"

type TestimonialsProps = {
  content: PageContent["testimonials"]
}

// The Depoimentos Section under the new design: each quote inside a border of
// the texture, which marks it as a quote in place of the base rule, signed
// with the person's initial and age, with no avatar.
export const Testimonials = ({ content }: TestimonialsProps) => (
  <Block title={content.title} subtitle={content.subtitle}>
    <ul className="grid gap-6 md:grid-cols-2">
      {content.quotes.map(({ _key, author, quote }) => (
        // The inner radius is the card's minus the p-1 border, so the two
        // curves stay parallel.
        <li key={_key} className="rounded-card bg-malha p-1">
          <figure className="flex h-full flex-col justify-between gap-6 rounded-[calc(var(--radius-card)-0.25rem)] bg-bg p-6">
            <blockquote className="border-l-0 pl-0">
              <p>{quote}</p>
            </blockquote>
            <figcaption className="font-dm font-black">{author}</figcaption>
          </figure>
        </li>
      ))}
    </ul>
  </Block>
)
