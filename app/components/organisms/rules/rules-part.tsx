import type { Rule } from "~/business/cms/rules.schema"
import { LongRichText } from "~/components/atoms/rich-text/rich-text"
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
    {rules.map((rule) =>
      rule._type === "callout" ? (
        <Callout key={rule._key} content={rule} headingLevel={3} />
      ) : (
        <div key={rule._key} className="flex flex-col gap-4">
          <h3>{rule.title}</h3>
          <LongRichText value={rule.body} />
          {rule.highlight && (
            <div
              role="note"
              className="flex flex-col gap-2 rounded-xl border-2 border-red bg-red/10 p-5"
            >
              {rule.highlight.title && (
                <h4 className="text-lg font-bold leading-snug">
                  {rule.highlight.title}
                </h4>
              )}
              <div className="flex min-w-0 flex-col gap-4">
                <LongRichText value={rule.highlight.body} />
              </div>
            </div>
          )}
        </div>
      ),
    )}
  </div>
)
