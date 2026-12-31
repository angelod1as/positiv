import type { PageSection } from "~/business/cms/page.schema"
import type { Rule } from "~/business/cms/rules.schema"
import { Block } from "./block"
import { Note } from "./note"

type RulesProps = {
  content: Extract<PageSection, { _type: "rulesSection" }>
  privateRules: Rule[] | null
}

// The Regras Section under the new design: its title, then each rule as a
// note. The private rules come from the loader, only for whoever may read
// them; with no rule to show, the Section stays out.
export const Rules = ({ content, privateRules }: RulesProps) => {
  const rules = content.part === "privateRules" ? privateRules : content.rules

  if (!rules?.length) return null

  return (
    <Block title={content.title} subtitle={content.subtitle}>
      <ul className="flex max-w-3xl list-none flex-col gap-4 pl-0">
        {rules.map((rule) => (
          <li key={rule._key} className="pl-0">
            <Note content={rule} headingLevel={content.title ? 3 : 2} />
          </li>
        ))}
      </ul>
    </Block>
  )
}
