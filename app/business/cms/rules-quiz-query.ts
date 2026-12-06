export const rulesQuizQuery = `*[_id == "rules"][0].quiz[]{
  key,
  kind,
  question,
  correctAnswers,
  incorrectAnswers
}`
