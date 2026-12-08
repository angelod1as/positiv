import type { Rule } from "~/business/cms/rules.schema"
import { Callout } from "~/components/pages/page/sections/callout-section"

type RulesPartProps = {
  title?: string | null
  subtitle?: string | null
  rules: Rule[]
}

export const RulesPart = ({ title, subtitle, rules }: RulesPartProps) => (
  <div className="flex flex-col gap-8">
    {(title || subtitle) && (
      <div className="flex flex-col gap-2">
        {title && <h2 className="border-b-0 pb-0">{title}</h2>}
        {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
      </div>
    )}
    {rules.map((rule) => (
      <Callout key={rule._key} content={rule} headingLevel={3} />
    ))}
  </div>
)
