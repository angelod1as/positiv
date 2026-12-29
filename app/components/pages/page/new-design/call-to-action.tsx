import type { PageContent } from "~/business/cms/content.schema"
import { Button } from "~/components/atoms/button/button"
import { RichText } from "~/components/atoms/rich-text/rich-text"
import paths from "~/lib/paths"
import { Block } from "./block"

type CallToActionProps = {
  content: PageContent["feedback"]
}

// The Feedback Section under the new design: an outlined card with a section
// title and its one filled action.
export const CallToAction = ({ content }: CallToActionProps) => (
  <Block>
    <div className="flex flex-col items-start gap-4 rounded-card border-2 border-ink p-6 md:p-10">
      <h2>{content.title}</h2>
      <p className="max-w-2xl">
        <RichText value={content.body} inline />
      </p>
      <Button size="lg" to={paths.root.FEEDBACK}>
        {content.ctaLabel}
      </Button>
    </div>
  </Block>
)
