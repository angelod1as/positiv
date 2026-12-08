import { textBodyProjection } from "./text-button-query"

// A Callout rule's body may hold Botões, which textBodyProjection resolves.
export const ruleProjection = `{
  _type,
  _key,
  title,
  _type == "callout" => { emoji, color, ${textBodyProjection} },
  _type != "callout" => { body, highlight{ title, body } }
}`

export const rulesQuery = `*[_id == "rules"][0]{
  generalRules[]${ruleProjection},
  agreements[]${ruleProjection},
  privateRules[]${ruleProjection}
}`
