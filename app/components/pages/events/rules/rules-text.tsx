import { ruleParts } from "~/business/cms/rule-parts"
import type { Rules } from "~/business/cms/rules.schema"
import {
  fallbackSystemCopy,
  type SystemCopy as Texts,
  systemCopyText,
} from "~/business/cms/system-copy"
import { rulesSystemCopyPage } from "~/business/cms/system-copy-pages"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { RulesPart } from "~/components/organisms/rules/rules-part"
import { Alert, AlertDescription } from "~/components/ui/alert"

export type RulesTexts = Texts<keyof typeof rulesSystemCopyPage.fields>

type RulesTextProps = { rules: Rules | null; text?: RulesTexts }

const partTitle = {
  generalRules: "generalRulesTitle",
  agreements: "agreementsTitle",
  privateRules: "privateRulesTitle",
} as const

export const RulesText = ({
  rules,
  text = fallbackSystemCopy(rulesSystemCopyPage),
}: RulesTextProps) => {
  return (
    <>
      <h1>
        <SystemCopy inline value={text.rulesTitle} />
      </h1>
      <SystemCopy value={text.rulesIntro} />

      {rules ? (
        ruleParts.map(
          (part) =>
            rules[part].length > 0 && (
              <RulesPart
                key={part}
                title={systemCopyText(text[partTitle[part]])}
                rules={rules[part]}
              />
            ),
        )
      ) : (
        <Alert>
          <AlertDescription>
            <SystemCopy inline value={text.rulesUnavailable} />
          </AlertDescription>
        </Alert>
      )}
    </>
  )
}
