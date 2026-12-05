// No ~ imports: the Studio package imports this file for its migration.
export type ParagraphBlock = {
  _type: "block"
  _key: string
  style: "normal"
  markDefs: never[]
  children: { _type: "span"; _key: string; text: string; marks: string[] }[]
}

// A blank line ends a paragraph. Keys follow the paragraph's position, so the
// same text always gives the same blocks.
export function paragraphBlocks(text: string): ParagraphBlock[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0)
    .map((paragraph, index) => ({
      _type: "block",
      _key: `paragraph${index}`,
      style: "normal",
      markDefs: [],
      children: [
        { _type: "span", _key: `paragraph${index}span`, text: paragraph, marks: [] },
      ],
    }))
}
