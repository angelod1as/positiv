import type { Rule, Rules } from "~/business/cms/rules.schema"
import { RulesPart } from "~/components/organisms/rules/rules-part"
import { PageTitle } from "~/components/pages/page/header/page-title"
import {
  fallbackSystemCopy,
  type SystemCopy as Texts,
  systemCopyText,
} from "~/business/cms/system-copy"
import { rulesSystemCopyPage } from "~/business/cms/system-copy-pages"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { Alert, AlertDescription } from "~/components/ui/alert"
import type { FCC } from "~types/utils/utils.types"

type RulesAndAgreementsProps = {
  rules: Rules | null
  text?: Texts<keyof typeof rulesSystemCopyPage.fields>
}

const Column: FCC = ({ children }) => (
  <section className="w-full px-4 py-8 md:px-6">
    <div className="mx-auto max-w-3xl">{children}</div>
  </section>
)

const Section = ({ heading, rules }: { heading: string; rules: Rule[] }) =>
  rules.length > 0 ? (
    <Column>
      <RulesPart title={heading} rules={rules} />
    </Column>
  ) : null

export const RulesAndAgreements = ({
  rules,
  text = fallbackSystemCopy(rulesSystemCopyPage),
}: RulesAndAgreementsProps) => (
  <div>
    <PageTitle
      content={{
        _type: "pageTitle",
        title: systemCopyText(text.rulesPageTitle),
      }}
    />

    {rules ? (
      <>
        <Section
          heading={systemCopyText(text.rulesHeading)}
          rules={[...rules.generalRules, ...rules.privateRules]}
        />
        <Section
          heading={systemCopyText(text.agreementsHeading)}
          rules={rules.agreements}
        />
      </>
    ) : (
      <Column>
        <Alert>
          <AlertDescription>
            <SystemCopy inline value={text.rulesUnavailable} />
          </AlertDescription>
        </Alert>
      </Column>
    )}
  </div>
)
