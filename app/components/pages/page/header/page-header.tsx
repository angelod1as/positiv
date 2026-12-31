import type { PageHeader as PageHeaderContent } from "~/business/cms/page.schema"
import { useNewDesign } from "~/lib/hooks/use-new-design"
import { Cover } from "../new-design/cover"
import { PageIntro } from "../new-design/page-intro"
import { PagePlaceholder } from "../placeholder/page-placeholder"
import { HomepageHero } from "./homepage-hero"
import { PageHero } from "./page-hero"
import { PageTitle } from "./page-title"

type PageHeaderProps = {
  header: PageHeaderContent
}

export const PageHeader = ({ header }: PageHeaderProps) => {
  const newDesign = useNewDesign()

  switch (header._type) {
    case "homepageHero":
      return newDesign ? (
        <Cover content={header} />
      ) : (
        <HomepageHero content={header} />
      )
    case "pageHero":
      return newDesign ? (
        <PageIntro content={header} />
      ) : (
        <PageHero content={header} />
      )
    case "pageTitle":
      return newDesign ? (
        <PageIntro content={header} />
      ) : (
        <PageTitle content={header} />
      )
    case "placeholder":
      return <PagePlaceholder variant="header" missing={header.missing} />
  }
}
