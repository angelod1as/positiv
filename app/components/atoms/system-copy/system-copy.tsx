import type { ReactNode } from "react"
import { type SystemText, withValues } from "~/business/cms/system-copy"
import { Copy } from "~/components/atoms/copy/copy"
import { LongRichText, RichText } from "~/components/atoms/rich-text/rich-text"

type SystemCopyProps = {
  value: SystemText
  inline?: boolean
  values?: Record<string, string>
}

export const SystemCopy = ({
  value,
  inline = false,
  values,
}: SystemCopyProps): ReactNode => {
  const filled = values ? withValues(value, values) : value

  switch (filled.format) {
    case "plain":
      return inline ? filled.text : <p>{filled.text}</p>
    case "markdown":
      return <Copy inline={inline}>{filled.text}</Copy>
    case "blocks":
      return <RichText value={filled.blocks} inline={inline} />
    case "longBlocks":
      return <LongRichText value={filled.blocks} bareLists />
  }
}
