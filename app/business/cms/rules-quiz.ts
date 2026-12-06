// No ~ imports: the Studio package imports this file for its validation and
// migration.
import { rulesQuestionsCopy } from "../../copy/system/rules-quiz"

export type RulesQuizKind = "single" | "multiple"

export type RulesQuizQuestion = {
  question: string
  kind: RulesQuizKind
  answers: { correct: string[]; incorrect: string[] }
}

/**
 * The quiz as the app grades it: questions keyed by their stable id, and the
 * one a veteran is always asked first.
 */
export type RulesQuiz = {
  opening: string
  questions: Record<string, RulesQuizQuestion>
}

// A veteran answers the opening question and two more; anything shorter than
// that plus one leaves nothing to save them.
export const RULES_QUIZ_MIN_QUESTIONS = 4

const blank = (text: string) => text.trim().length === 0

function repeated(texts: string[]): string[] {
  const seen = new Set<string>()
  const twice = new Set<string>()
  for (const text of texts.map((entry) => entry.trim())) {
    if (seen.has(text)) twice.add(text)
    seen.add(text)
  }
  return [...twice]
}

/**
 * What stops a question from being answerable — each a sentence an Editor
 * reads in the Studio. The app drops a quiz with any of them for the code copy.
 */
export function questionProblems({
  question,
  kind,
  answers: { correct, incorrect },
}: RulesQuizQuestion): string[] {
  const problems: string[] = []

  if (blank(question)) problems.push("A pergunta não pode ficar em branco.")

  if (correct.length === 0) {
    problems.push("Marque pelo menos uma resposta certa.")
  } else if (kind === "single" && correct.length > 1) {
    problems.push(
      "Uma pergunta de resposta única tem exatamente uma resposta certa. Com mais de uma, escolha resposta múltipla.",
    )
  } else if (kind === "multiple" && correct.length < 2) {
    problems.push(
      "Uma pergunta de resposta múltipla tem pelo menos duas respostas certas. Com uma só, escolha resposta única.",
    )
  }

  if (incorrect.length === 0) {
    problems.push("Inclua pelo menos uma resposta errada.")
  }

  const all = [...correct, ...incorrect]

  if (all.some(blank)) problems.push("Nenhuma resposta pode ficar em branco.")

  for (const answer of repeated(all.filter((answer) => !blank(answer)))) {
    problems.push(`Esta resposta aparece mais de uma vez: ${answer}`)
  }

  return problems
}

export function quizProblems(questions: { key?: string }[]): string[] {
  const problems: string[] = []

  if (questions.length < RULES_QUIZ_MIN_QUESTIONS) {
    problems.push(
      `O teste precisa de pelo menos ${RULES_QUIZ_MIN_QUESTIONS} perguntas.`,
    )
  }

  const keys = questions
    .map(({ key }) => key)
    .filter((key): key is string => key !== undefined)

  for (const key of repeated(keys)) {
    problems.push(
      `Uma pergunta é cópia de outra (${key}). Apague a cópia e crie de novo.`,
    )
  }

  return problems
}

const CODE_OPENING = "trigger" satisfies keyof typeof rulesQuestionsCopy

/**
 * The quiz written in code, in the shape a published one takes: the opening
 * question first, and each question's kind spelled out — one right answer is
 * a single choice, more than one a multiple choice.
 */
export function codeRulesQuiz(): RulesQuiz {
  const { [CODE_OPENING]: opening, ...rest } = rulesQuestionsCopy

  const questions = Object.entries({ [CODE_OPENING]: opening, ...rest }).map(
    ([id, { question, answers }]): [string, RulesQuizQuestion] => {
      const correct: string[] = Object.values(answers.correct)
      return [
        id,
        {
          question,
          kind: correct.length === 1 ? "single" : "multiple",
          answers: { correct, incorrect: Object.values(answers.incorrect) },
        },
      ]
    },
  )

  return { opening: CODE_OPENING, questions: Object.fromEntries(questions) }
}
