import type { PageHeader } from "~/business/cms/page.schema"
import { RichText } from "~/components/atoms/rich-text/rich-text"

type PageIntroProps = {
  content: Extract<PageHeader, { _type: "pageHero" | "pageTitle" }>
}

// The Page Header of every Page but the homepage, under the new design: the
// title in the text colour on the start of the content column, and the
// Editor's words under it at a reading width. A Hero adds a strip of the
// texture over the title, a detail that sets it apart from a plain Title.
export const PageIntro = ({ content }: PageIntroProps) => (
  <header className="bg-bg px-4 pt-12 md:px-6 md:pt-16">
    <div className="mx-auto flex max-w-6xl flex-col gap-4">
      {content._type === "pageHero" && (
        <span
          aria-hidden
          data-testid="page-intro-strip"
          className="h-2 w-24 rounded-full bg-malha"
        />
      )}
      <h1>{content.title}</h1>
      {content._type === "pageHero" ? (
        <p className="max-w-prose text-soft">
          <RichText value={content.subtitle} inline />
        </p>
      ) : (
        content.intro && (
          <p className="max-w-prose text-soft">{content.intro}</p>
        )
      )}
    </div>
  </header>
)
