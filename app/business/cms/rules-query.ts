import { textBodyProjection } from "./text-button-query"

export const ruleProjection = `{
  _type,
  _key,
  title,
  body,
  _type == "callout" => { emoji, color, ${textBodyProjection} },
  _type != "callout" => { highlight{ title, body } }
}`

export const rulesQuery = `*[_id == "rules"][0]{
  generalRules[]${ruleProjection},
  agreements[]${ruleProjection},
  privateRules[]${ruleProjection}
}`
