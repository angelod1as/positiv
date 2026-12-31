import { useId, useState } from "react"
import type { PageSection } from "~/business/cms/page.schema"
import { Button } from "~/components/design/button"
import { homepageCopy } from "~/copy/homepage"
import { formatStatValue } from "../sections/format-stat"
import { ChartDrawing, DataTable } from "../sections/chart-section"
import { Block } from "./block"

type ChartProps = {
  content: Extract<PageSection, { _type: "chartSection" }>
  followsText?: boolean
}

// The Gráfico Section under the new design: the title with the Resumo under
// it as the Block's subtitle, the same drawing as before and an outlined
// button that opens the data as a table.
export const Chart = ({ content, followsText }: ChartProps) => {
  const [showData, setShowData] = useState(false)
  const tableId = useId()
  const format = (value: number) => formatStatValue(value, content.unit)

  return (
    <Block
      title={content.title}
      subtitle={content.summary}
      className={followsText ? "pt-0" : undefined}
    >
      <ChartDrawing content={content} format={format} />
      <div className="flex flex-col items-start gap-4">
        <Button
          variant="outlined"
          aria-expanded={showData}
          aria-controls={tableId}
          onClick={() => setShowData((shown) => !shown)}
        >
          {showData ? homepageCopy.chart.hideData : homepageCopy.chart.viewData}
        </Button>
        <div id={tableId} className="w-full">
          {showData && <DataTable content={content} format={format} />}
        </div>
      </div>
    </Block>
  )
}
