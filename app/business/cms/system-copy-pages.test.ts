import { describe, expect, it } from "vitest"
import { textHrefSchema } from "./content.schema"
import {
  likertSystemCopyPage,
  surveySystemCopyPage,
  SYSTEM_COPY_PAGES,
  type SystemCopyPage,
} from "./system-copy-pages"

describe.each(SYSTEM_COPY_PAGES.map((page) => [page.title, page] as const))(
  "the %s system copy",
  (_title, page) => {
    it("gives every text in code a field with a Portuguese title", () => {
      const untitled = Object.keys(page.fallback).filter((key) => {
        const field = (page.fields as Record<string, { title?: string }>)[key]
        return !field?.title?.trim()
      })

      expect(untitled).toEqual([])
    })

    it("has no field for a text that is not in code", () => {
      expect(Object.keys(page.fields).sort()).toEqual(
        Object.keys(page.fallback).sort(),
      )
    })

    it("tells the Editor where each text appears", () => {
      const undescribed = Object.entries(page.fields)
        .filter(([, field]) => !field.description.trim())
        .map(([key]) => key)

      expect(undescribed).toEqual([])
    })

    it("puts every text in a section with the address of its page", () => {
      const sections: Record<string, { path: string } | undefined> = page.sections
      const misplaced = Object.entries(page.fields)
        .filter(([, field]) => !sections[field.section]?.path.startsWith("/"))
        .map(([key]) => key)

      expect(misplaced).toEqual([])
    })

    it("uses only the variables each field declares in its code text", () => {
      const tokens = Object.entries(page.fallback).flatMap(([key, text]) =>
        [...text.matchAll(/\{\{([^{}]*)\}\}/g)]
          .map((match) => match[1].trim())
          .filter(
            (name) =>
              !(page.fields as Record<string, { variables: readonly string[] }>)[
                key
              ].variables.includes(name),
          )
          .map((name) => `${key}: {{${name}}}`),
      )

      expect(tokens).toEqual([])
    })
  },
)

describe("the system copy pages", () => {
  it("give every page its own document", () => {
    const ids = SYSTEM_COPY_PAGES.map((page) => page.documentId)

    expect(new Set(ids).size).toBe(ids.length)
  })

  it("name a document of their own systemCopy<Area>", () => {
    SYSTEM_COPY_PAGES.filter((page) => page.documentType === undefined).forEach(
      (page) => expect(page.documentId).toMatch(/^systemCopy[A-Z]\w*$/),
    )
  })
})

describe("the Escala de Likert texts", () => {
  const sections: SystemCopyPage["sections"] = likertSystemCopyPage.sections
  const sectionOf = (key: keyof typeof likertSystemCopyPage.fields) =>
    sections[likertSystemCopyPage.fields[key].section]

  it("live in the Escala de Likert document, beside the statements", () => {
    expect(likertSystemCopyPage.documentId).toBe("likertScale")
    expect(likertSystemCopyPage.documentType).toBe("likertScale")
  })

  it("place the answer screen's texts with the statements", () => {
    for (const key of [
      "title",
      "answerIntro",
      "beforeApplying",
      "unavailable",
      "scaleChanged",
    ] as const) {
      expect(sectionOf(key)).toEqual({
        title: "Afirmações",
        path: "/conta/escala/responder",
      })
    }
  })

  it("let the introduction have paragraphs, bold, italics and links", () => {
    expect(likertSystemCopyPage.fields.answerIntro.format).toBe("rich")
    expect(
      likertSystemCopyPage.fallback.answerIntro.split("\n\n").length,
    ).toBeGreaterThan(1)
  })

  it("write the introduction in code without the published typo", () => {
    expect(likertSystemCopyPage.fallback.answerIntro).toContain(
      "discussões de assuntos relevantes para a Positiv",
    )
  })

  it("place the history's texts in their own section, on Minhas festas", () => {
    for (const key of ["sent", "historyIntro", "empty"] as const) {
      expect(sectionOf(key)).toEqual({
        title: "Histórico",
        path: "/dashboard/minhas-festas",
      })
    }
  })
})

describe("the system copy texts in code", () => {
  // A formatted text's links take a page of the site, https or an e-mail: any
  // other link in the code copy would be refused once the migration wrote it.
  it("link only to what the Studio accepts", () => {
    const refused = SYSTEM_COPY_PAGES.flatMap((page) =>
      Object.entries(page.fallback)
        .filter(([key]) => page.fields[key].format !== "plain")
        .flatMap(([key, text]) =>
          [...text.matchAll(/\]\(([^)]*)\)/g)]
            .map((match) => match[1])
            .filter((href) => !textHrefSchema.safeParse(href).success)
            .map((href) => `${page.title} ${key}: ${href}`),
        ),
    )

    expect(refused).toEqual([])
  })
})

describe("the Pesquisa pós-festa texts", () => {
  const sections: SystemCopyPage["sections"] = surveySystemCopyPage.sections
  const sectionOf = (key: keyof typeof surveySystemCopyPage.fields) =>
    sections[surveySystemCopyPage.fields[key].section]

  it("live in the survey document, after its questions", () => {
    expect(surveySystemCopyPage.documentId).toBe("postEventSurvey")
    expect(surveySystemCopyPage.documentType).toBe("postEventSurvey")
    expect(surveySystemCopyPage.title).toBe("Pesquisa pós-festa")
    expect(SYSTEM_COPY_PAGES).toContain(surveySystemCopyPage)
  })

  it("leave the text before the questions to the survey's opening", () => {
    expect(surveySystemCopyPage.fields).not.toHaveProperty("intro")
  })

  it("place the questions screen's texts on the survey address", () => {
    for (const key of ["groupNotice", "unavailable", "surveyChanged"] as const) {
      expect(sectionOf(key)).toEqual({
        title: "Tela das perguntas",
        path: "/pesquisa/[evento]",
      })
    }
  })

  it("give every refusal its own notice", () => {
    for (const key of [
      "notFound",
      "notOpen",
      "closed",
      "notAttended",
    ] as const) {
      expect(sectionOf(key)?.title).toBe("Avisos")
    }
  })

  it("say the survey is answered in a section of its own", () => {
    for (const key of ["answered", "sent"] as const) {
      expect(sectionOf(key)?.title).toBe("Pesquisa respondida")
    }
  })

  it("place the person's answers' texts on a screen of their own", () => {
    for (const key of ["answersTitle", "answersIntro", "answersEmpty"] as const) {
      expect(sectionOf(key)).toEqual({
        title: "Suas respostas",
        path: "/pesquisa/[evento]/respostas",
      })
    }
  })

  it("tell the person not to leave the group for 30 days", () => {
    expect(surveySystemCopyPage.fallback.groupNotice).toContain("30 dias")
  })
})
