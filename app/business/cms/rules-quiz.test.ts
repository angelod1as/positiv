import { describe, expect, it } from "vitest"
import {
  codeRulesQuiz,
  quizProblems,
  RULES_QUIZ_MIN_QUESTIONS,
  type RulesQuizQuestion,
  questionProblems,
} from "./rules-quiz"

const single = (fields: Partial<RulesQuizQuestion> = {}): RulesQuizQuestion => ({
  question: "Quem limpa?",
  kind: "single",
  answers: { correct: ["Todo mundo"], incorrect: ["O motel"] },
  ...fields,
})

const multiple = (
  fields: Partial<RulesQuizQuestion> = {},
): RulesQuizQuestion => ({
  question: "Quais estão certas?",
  kind: "multiple",
  answers: { correct: ["Uma", "Outra"], incorrect: ["Errada"] },
  ...fields,
})

describe("questionProblems", () => {
  it("accepts a single-answer question with one right answer", () => {
    expect(questionProblems(single())).toEqual([])
  })

  it("accepts a multiple-answer question with two right answers", () => {
    expect(questionProblems(multiple())).toEqual([])
  })

  it("refuses a question nobody can get right", () => {
    expect(
      questionProblems(single({ answers: { correct: [], incorrect: ["O motel"] } })),
    ).toContain("Marque pelo menos uma resposta certa.")
  })

  it("refuses a single-answer question with two right answers", () => {
    expect(
      questionProblems(
        single({ answers: { correct: ["A", "B"], incorrect: ["C"] } }),
      ),
    ).toContain(
      "Uma pergunta de resposta única tem exatamente uma resposta certa. Com mais de uma, escolha resposta múltipla.",
    )
  })

  it("refuses a multiple-answer question with a single right answer", () => {
    expect(
      questionProblems(
        multiple({ answers: { correct: ["A"], incorrect: ["C"] } }),
      ),
    ).toContain(
      "Uma pergunta de resposta múltipla tem pelo menos duas respostas certas. Com uma só, escolha resposta única.",
    )
  })

  it("refuses a question with no wrong answer, which tests nothing", () => {
    expect(
      questionProblems(single({ answers: { correct: ["A"], incorrect: [] } })),
    ).toContain("Inclua pelo menos uma resposta errada.")
  })

  it("refuses a blank question or a blank answer", () => {
    expect(questionProblems(single({ question: " " }))).toContain(
      "A pergunta não pode ficar em branco.",
    )
    expect(
      questionProblems(single({ answers: { correct: ["A"], incorrect: [" "] } })),
    ).toContain("Nenhuma resposta pode ficar em branco.")
  })

  it("refuses an answer that is both right and wrong", () => {
    expect(
      questionProblems(
        single({ answers: { correct: ["Sim"], incorrect: ["Não", "Sim "] } }),
      ),
    ).toContain("Esta resposta aparece mais de uma vez: Sim")
  })
})

describe("quizProblems", () => {
  const quiz = (count: number) =>
    Array.from({ length: count }, (_, index) => ({ key: `q${index}` }))

  it("accepts a quiz long enough for the veterans' short run", () => {
    expect(quizProblems(quiz(RULES_QUIZ_MIN_QUESTIONS))).toEqual([])
  })

  it("refuses a quiz shorter than that", () => {
    expect(quizProblems(quiz(RULES_QUIZ_MIN_QUESTIONS - 1))).toContain(
      `O teste precisa de pelo menos ${RULES_QUIZ_MIN_QUESTIONS} perguntas.`,
    )
  })

  it("refuses two questions with the same key", () => {
    expect(
      quizProblems([...quiz(RULES_QUIZ_MIN_QUESTIONS), { key: "q0" }]),
    ).toContain(
      "Uma pergunta é cópia de outra (q0). Apague a cópia e crie de novo.",
    )
  })
})

describe("codeRulesQuiz", () => {
  it("is a quiz the Studio would accept", () => {
    const { questions } = codeRulesQuiz()

    expect(
      quizProblems(Object.keys(questions).map((key) => ({ key }))),
    ).toEqual([])
    for (const question of Object.values(questions)) {
      expect(questionProblems(question)).toEqual([])
    }
  })

  it("opens a veteran's run on how they are", () => {
    const { opening, questions } = codeRulesQuiz()

    expect(opening).toBe("trigger")
    expect(Object.keys(questions)[0]).toBe("trigger")
  })

  it("asks for every right answer when a question has more than one", () => {
    const { questions } = codeRulesQuiz()

    expect(questions["protection-2"].kind).toBe("multiple")
    expect(questions.phone.kind).toBe("single")
  })
})
