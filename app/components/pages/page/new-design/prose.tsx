import type { PageSection } from "~/business/cms/page.schema"
import { LongRichText } from "~/components/atoms/rich-text/rich-text"
import { Block } from "./block"

type ProseProps = {
  content: Extract<PageSection, { _type: "richTextSection" }>
}

// The Texto Section under the new design: the Editor's text on the start of
// the content column, never wider than a comfortable line (max-w-prose, about
// 65 characters).
export const Prose = ({ content }: ProseProps) => (
  <Block title={content.title}>
    <div data-testid="prose-body" className="flex max-w-prose flex-col gap-6 [&_:is(p,li)_a]:font-bold">
      <LongRichText value={content.body} />
    </div>
  </Block>
)
