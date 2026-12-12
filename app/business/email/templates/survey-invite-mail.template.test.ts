import { describe, expect, it } from "vitest"
import type { SurveyInviteCopy } from "~/business/email/survey-invite-mail-copy"
import { surveyInviteMailTemplate } from "./survey-invite-mail.template"

const input = {
  displayName: "Ana",
  eventTitle: "Festa",
  eventEmoji: "🎉",
  surveyUrl: "https://www.positivparty.com/pesquisa/abc",
  expiresAt: "2026-12-17T14:00:00.000Z",
}

const copy: SurveyInviteCopy = {
  subject: "Pesquisa: {{evento}}",
  heading: "Conta pra gente",
  bodyParagraphs: ["Oi {{nome}}, como foi a <strong>{{evento}}</strong>? Até {{prazo}}."],
  cta: "Responder",
}

describe("surveyInviteMailTemplate", () => {
  it("renders the copy it is given, filling the placeholders", () => {
    const html = surveyInviteMailTemplate(input, copy)

    expect(html).toContain("Conta pra gente")
    expect(html).toContain(
      "Oi Ana, como foi a <strong>🎉&nbsp;Festa</strong>? Até 17/12/2026.",
    )
    expect(html).toContain("Responder")
  })

  it("links the button to the person's own survey", () => {
    const html = surveyInviteMailTemplate(input, copy)

    expect(html).toContain('href="https://www.positivparty.com/pesquisa/abc"')
  })

  it("dates the deadline in São Paulo, not in UTC", () => {
    const html = surveyInviteMailTemplate(
      { ...input, expiresAt: "2026-12-18T01:00:00.000Z" },
      copy,
    )

    expect(html).toContain("Até 17/12/2026.")
  })

  it("says until when the link works even with the code copy", () => {
    expect(surveyInviteMailTemplate(input)).toContain("17/12/2026")
  })

  it("HTML-escapes the heading and button an Editor typed", () => {
    const html = surveyInviteMailTemplate(input, {
      ...copy,
      heading: "Festa & conversa",
      cta: "<b>Ir</b>",
    })

    expect(html).toContain("Festa &amp; conversa")
    expect(html).toContain("&lt;b&gt;Ir&lt;/b&gt;")
  })

  it("HTML-escapes a value so a participant cannot inject markup", () => {
    const html = surveyInviteMailTemplate(
      { ...input, displayName: '<img src=x onerror="steal()">' },
      copy,
    )

    expect(html).not.toContain("onerror")
  })

  it("throws on a body placeholder outside the whitelist", () => {
    expect(() =>
      surveyInviteMailTemplate(input, {
        ...copy,
        bodyParagraphs: ["Pague em {{boleto}}."],
      }),
    ).toThrow(/boleto/)
  })

  it("throws on a placeholder in the button", () => {
    expect(() =>
      surveyInviteMailTemplate(input, { ...copy, cta: "{{nome}}" }),
    ).toThrow(/nome/)
  })
})
