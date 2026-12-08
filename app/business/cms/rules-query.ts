import { textBodyProjection } from "./text-button-query"

// A Callout rule reads its body again through textBodyProjection, which
// resolves its Botões; the later key wins over the plain body above.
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
