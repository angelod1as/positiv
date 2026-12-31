import type { ReactNode } from "react"
import { Card } from "~/components/design/card"

type NewDesignAuthScreenProps = {
  title: ReactNode
  /** What the screen is for, above the card. */
  intro?: ReactNode
  /** The links to the other screens of the flow, under the card. */
  footer?: ReactNode
  children: ReactNode
}

// Links in text are bold and underlined in the text color
// (docs/design-system.md, Links in text). Only those inside a paragraph or a
// list item, which is where the Studio's texts put them: a link drawn as a
// button keeps the button's colors.
const textLinks = "[&_:is(p,li)_a]:font-bold [&_:is(p,li)_a]:text-ink"

/**
 * A screen of signing in or up under the new design: the title, what it is
 * for, the form or the message in an outlined card, then the links onward.
 */
export const NewDesignAuthScreen = ({
  title,
  intro,
  footer,
  children,
}: NewDesignAuthScreenProps) => (
  <section className="flex flex-col gap-6 py-12">
    <div className="flex flex-col gap-3">
      <h1>{title}</h1>
      {intro ? (
        <div className={`flex flex-col gap-2 text-body text-soft ${textLinks}`}>
          {intro}
        </div>
      ) : null}
    </div>
    <Card variant="outlined" className={`flex flex-col gap-6 ${textLinks}`}>
      {children}
    </Card>
    {footer ? (
      <div className={`flex flex-col gap-2 text-support ${textLinks}`}>
        {footer}
      </div>
    ) : null}
  </section>
)
