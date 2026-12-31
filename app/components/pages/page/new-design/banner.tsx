import type { PageContent } from "~/business/cms/content.schema"
import { Link } from "~/components/atoms/link/link"
import { RichText } from "~/components/atoms/rich-text/rich-text"
import { Button } from "~/components/design/button"
import { homepageCopy } from "~/copy/homepage"
import paths from "~/lib/paths"
import { Block } from "./block"

const { ctaBanner } = homepageCopy

type BannerProps = {
  content: PageContent["ctaBanner"]
  isLoggedIn: boolean
}

// The Chamada Section under the new design: an outlined card with a section
// title and one filled action, to sign in or, signed in, to one's own area.
// The whole texture belongs to the cover alone.
export const Banner = ({ content, isLoggedIn }: BannerProps) => (
  <Block>
    <div className="flex flex-col items-start gap-4 rounded-card border-2 border-ink p-6 md:p-10">
      <h2>{content.title}</h2>
      <p className="max-w-prose [&_a]:font-bold">
        <RichText value={content.body} inline />
      </p>
      <Button asChild>
        <Link
          variant="unstyled"
          to={isLoggedIn ? paths.dash.DASHBOARD : paths.auth.LOGIN}
        >
          {isLoggedIn ? ctaBanner.loggedInCta : ctaBanner.loggedOutCta}
        </Link>
      </Button>
    </div>
  </Block>
)
