export const ruleProjection = `{
  _type,
  _key,
  emoji,
  title,
  body,
  color
}`

export const rulesQuery = `*[_id == "rules"][0]{
  generalRules[]${ruleProjection},
  agreements[]${ruleProjection},
  privateRules[]${ruleProjection}
}`
