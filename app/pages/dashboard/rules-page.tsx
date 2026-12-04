import { loadRules } from "~/business/cms/load-rules.server"
import { rulesSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { RulesAndAgreements } from "~/components/pages/rules/rules-and-agreements"
import { metaCopy } from "~/copy/meta"
import { createMetaArray } from "~/lib/helpers/meta"
import type { Route } from "./+types/rules-page"

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.rules.title)
}

export async function loader({ request }: Route.LoaderArgs) {
  const [rules, systemCopy] = await Promise.all([
    loadRules(),
    loadSystemCopy(rulesSystemCopyPage, request),
  ])
  return { rules, systemCopy }
}

const RulesPage = ({ loaderData }: Route.ComponentProps) => {
  const { copy: text, live } = useSystemCopy(
    rulesSystemCopyPage,
    loaderData.systemCopy,
  )

  return (
    <>
      {live}
      <RulesAndAgreements rules={loaderData.rules} text={text} />
    </>
  )
}

export default RulesPage
