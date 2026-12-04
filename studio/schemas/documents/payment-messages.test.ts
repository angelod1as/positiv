import { describe, expect, it } from "vitest"

import {
  PAYMENT_MESSAGE_VARIABLES as APP_PAYMENT_MESSAGE_VARIABLES,
  unknownVariables as appUnknownVariables,
} from "../../../app/business/cms/payment-message"
import { paymentSystemCopy } from "../../../app/copy/system/payment"
import { pathsOf } from "../../test/errors"
import { validateDocumentOf } from "../../test/validate"
import {
  PAYMENT_MESSAGE_VARIABLES,
  paymentMessages as paymentMessagesType,
  unknownVariableProblem,
} from "./payment-messages"

const paymentMessages = {
  ...paymentSystemCopy,
  whatsappMessage:
    "Oi, {{nome}}! Aqui está o link para o pagamento da {{evento}}: {{link}} (vale até {{data}}). {{formas}}",
}

function validate(fields: Record<string, unknown>) {
  return validateDocumentOf("paymentMessages", { ...paymentMessages, ...fields })
}

describe("paymentMessages", () => {
  it("keeps the WhatsApp message first, then the payment screens' texts in their sections", () => {
    const fields = paymentMessagesType.fields.map((field) => [
      field.name,
      "fieldset" in field ? field.fieldset : undefined,
    ])

    expect(fields[0]).toEqual(["whatsappMessage", undefined])
    expect(fields).toContainEqual(["paymentTitle", "payment"])
    expect(fields).toContainEqual(["thanksBody", "thanks"])
  })

  it("lets the page texts use only their own variables", async () => {
    expect(
      pathsOf(await validate({ priceIntro: "Custa {{preco}}." })),
    ).toContain("priceIntro")
  })

  it("accepts a message using every known variable", async () => {
    expect(await validate(paymentMessages)).toEqual([])
  })

  it("accepts a message with no variables", async () => {
    expect(await validate({ whatsappMessage: "Fale com a organização." })).toEqual(
      [],
    )
  })

  it("requires the message", async () => {
    expect(
      pathsOf(await validate({ whatsappMessage: undefined })),
    ).toContain("whatsappMessage")
  })

  it("rejects an unknown variable", async () => {
    expect(
      pathsOf(await validate({ whatsappMessage: "Pague em {{boleto}}." })),
    ).toContain("whatsappMessage")
  })

  it("rejects a malformed token instead of accepting its braces", async () => {
    expect(
      pathsOf(await validate({ whatsappMessage: "Olá {{ nome-completo }}" })),
    ).toContain("whatsappMessage")
  })

  it("titles the preview Mensagens de pagamento", () => {
    expect(paymentMessagesType.preview?.prepare?.()).toEqual({
      title: "Mensagens de pagamento",
    })
  })
})

describe("unknownVariableProblem", () => {
  it("passes every documented variable, spaced or tight", () => {
    expect(unknownVariableProblem("{{link}} {{ data }} {{nome}}")).toBe(true)
    expect([...PAYMENT_MESSAGE_VARIABLES]).toEqual([
      "link",
      "data",
      "nome",
      "evento",
      "formas",
    ])
  })

  it("names the first unknown variable it finds", () => {
    const problem = unknownVariableProblem("{{link}} e {{boleto}}")
    expect(problem).toContain("{{boleto}}")
  })

  // The app renderer keeps its own copy of this list across the package
  // boundary. If one side gains a variable the other does not, the Studio would
  // accept a message the app rejects. This ties the two together.
  it("stays in step with the app renderer's variable set", () => {
    expect([...PAYMENT_MESSAGE_VARIABLES]).toEqual([
      ...APP_PAYMENT_MESSAGE_VARIABLES,
    ])
  })

  it("passes an empty or missing value", () => {
    expect(unknownVariableProblem("")).toBe(true)
    expect(unknownVariableProblem(undefined)).toBe(true)
  })

  // The regex, not only the variable list, is duplicated across the boundary.
  // Assert both implementations agree on the same inputs so neither drifts.
  it.each([
    "{{link}}",
    "{{ data }}",
    "Oi {{nome}}, {{evento}} {{formas}}",
    "{{boleto}}",
    "{{ nome-completo }}",
    "{{#if link}}",
    "{{link.href}}",
    "{{}}",
    "sem variável",
  ])("agrees with the app renderer on %s", (input) => {
    const studioAccepts = unknownVariableProblem(input) === true
    const appAccepts = appUnknownVariables(input).length === 0
    expect(studioAccepts).toBe(appAccepts)
  })
})
