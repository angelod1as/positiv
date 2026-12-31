import type { PageSection } from "~/business/cms/page.schema"
import { AnalyticsOptOut } from "~/components/molecules/analytics-opt-out/analytics-opt-out"
import { Block } from "./block"

type SystemComponentProps = {
  content: Extract<PageSection, { _type: "systemComponent" }>
}

const components = {
  analyticsOptOut: AnalyticsOptOut,
} satisfies Record<SystemComponentProps["content"]["component"], unknown>

// A piece of the Platform an Editor places on a Page, on the new design's
// column and section space.
export const SystemComponent = ({ content }: SystemComponentProps) => {
  const Component = components[content.component]

  return (
    <Block>
      <div className="max-w-prose">
        <Component />
      </div>
    </Block>
  )
}
