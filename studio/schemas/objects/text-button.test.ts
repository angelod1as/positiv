import { createSchema, isArraySchemaType } from "sanity"
import { describe, expect, it } from "vitest"

import { pathsOf } from "../../test/errors"
import { sections } from "../../test/sections"
import { validateValueOf } from "../../test/validate"
import { schemaTypes } from "../schema-types"
import { textButton as textButtonType } from "./text-button"

const toPage = {
  _type: "textButton",
  _key: "b1",
  label: "Quero participar",
  page: { _type: "reference", _ref: "seed-page-sobre" },
  style: "primary",
}

const toUrl = {
  _type: "textButton",
  _key: "b1",
  label: "Instagram",
  url: "https://instagram.com/positivparty",
  style: "secondary",
}

describe("textButton", () => {
  it("accepts a label, a Page and a style", async () => {
    expect(await validateValueOf("textButton", toPage)).toEqual([])
  })

  it("accepts a label, an https URL and a style", async () => {
    expect(await validateValueOf("textButton", toUrl)).toEqual([])
  })

  it("accepts a relative URL", async () => {
    expect(
      await validateValueOf("textButton", { ...toUrl, url: "/eventos" }),
    ).toEqual([])
  })

  it("rejects a protocol-relative URL, as a link does", async () => {
    expect(
      await validateValueOf("textButton", { ...toUrl, url: "//evil.com" }),
    ).not.toEqual([])
  })

  it("requires the label", async () => {
    const errors = await validateValueOf("textButton", {
      ...toPage,
      label: undefined,
    })

    expect(pathsOf(errors)).toContain("textButton.label")
  })

  it("requires the style", async () => {
    const errors = await validateValueOf("textButton", {
      ...toPage,
      style: undefined,
    })

    expect(pathsOf(errors)).toContain("textButton.style")
  })

  it("rejects a button with neither a Page nor a URL", async () => {
    expect(
      await validateValueOf("textButton", { ...toPage, page: undefined }),
    ).toContainEqual({
      path: "textButton",
      message: "Escolha uma página ou escreva um endereço",
    })
  })

  it("rejects a button with both a Page and a URL", async () => {
    expect(
      await validateValueOf("textButton", { ...toPage, url: "/eventos" }),
    ).toContainEqual({
      path: "textButton",
      message: "Use uma página ou um endereço, não os dois",
    })
  })

  it("offers the Principal and Secundário styles", () => {
    const style = textButtonType.fields.find((field) => field.name === "style")

    expect(style?.options).toEqual(
      expect.objectContaining({
        list: [
          { title: "Principal", value: "primary" },
          { title: "Secundário", value: "secondary" },
        ],
      }),
    )
  })

  it("shows the label and the style in the preview", () => {
    expect(
      textButtonType.preview?.prepare?.({
        title: "Quero participar",
        style: "secondary",
        url: "/eventos",
        pageTitle: undefined,
      }),
    ).toEqual(
      expect.objectContaining({
        title: "Quero participar",
        subtitle: "Botão secundário, /eventos",
      }),
    )
  })

  // E-mails and system copy are not pages: a button only goes in a Callout
  // or a Texto Section.
  it("is offered only by the page texts", () => {
    const schema = createSchema({ name: "text-button", types: schemaTypes })
    const offering = schemaTypes
      .map(({ name }) => schema.get(name))
      .filter(
        (type) =>
          type &&
          isArraySchemaType(type) &&
          type.of.some((member) => member.name === "textButton"),
      )
      .map((type) => type?.name)

    expect(offering).toEqual(["calloutText", "sectionText"])
  })

  it.each([
    ["callout", sections.callout],
    ["richTextSection", sections.richTextSection],
  ] as const)("is accepted in the body of a %s", async (name, section) => {
    expect(
      await validateValueOf(name, {
        ...section,
        body: [...section.body, toPage, toUrl],
      }),
    ).toEqual([])
  })

  it("reports a button without a target at its own path", async () => {
    const errors = await validateValueOf("callout", {
      ...sections.callout,
      body: [...sections.callout.body, { ...toPage, page: undefined }],
    })

    expect(pathsOf(errors)).toContain("callout.body.b1")
  })
})
