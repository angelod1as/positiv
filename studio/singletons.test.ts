import type { DocumentActionComponent, TemplateItem } from "sanity"
import { describe, expect, it } from "vitest"

import { singletonActions, withoutSingletons } from "./singletons"

function action(
  name: DocumentActionComponent["action"],
): DocumentActionComponent {
  return Object.assign(() => null, { action: name })
}

const allActions = [
  action("publish"),
  action("discardChanges"),
  action("restore"),
  action("unpublish"),
  action("duplicate"),
  action("delete"),
]

function names(actions: DocumentActionComponent[]) {
  return actions.map((candidate) => candidate.action)
}

describe("singletonActions", () => {
  it("keeps Site Settings from being deleted, duplicated or unpublished", () => {
    expect(
      names(singletonActions(allActions, { schemaType: "siteSettings" })),
    ).toEqual(["publish", "discardChanges", "restore"])
  })

  it("keeps Payment Messages from being deleted, duplicated or unpublished", () => {
    expect(
      names(singletonActions(allActions, { schemaType: "paymentMessages" })),
    ).toEqual(["publish", "discardChanges", "restore"])
  })

  it("keeps the Likert scale from being deleted, duplicated or unpublished", () => {
    expect(
      names(singletonActions(allActions, { schemaType: "likertScale" })),
    ).toEqual(["publish", "discardChanges", "restore"])
  })

  it("keeps the Rules from being deleted, duplicated or unpublished", () => {
    expect(
      names(singletonActions(allActions, { schemaType: "rules" })),
    ).toEqual(["publish", "discardChanges", "restore"])
  })

  it("keeps the system copy of a page from being deleted, duplicated or unpublished", () => {
    expect(
      names(singletonActions(allActions, { schemaType: "systemCopyLikertAnswer" })),
    ).toEqual(["publish", "discardChanges", "restore"])
  })

  it("leaves every other document's actions alone", () => {
    expect(singletonActions(allActions, { schemaType: "person" })).toEqual(
      allActions,
    )
  })
})

describe("withoutSingletons", () => {
  it("offers every non-singleton template, including a homepage", () => {
    const templates: TemplateItem[] = [
      { templateId: "homepage" },
      { templateId: "person" },
    ]

    expect(withoutSingletons(templates)).toEqual(templates)
  })

  it("does not offer a second copy of any singleton when creating a document", () => {
    const templates: TemplateItem[] = [
      { templateId: "siteSettings" },
      { templateId: "paymentMessages" },
      { templateId: "likertScale" },
      { templateId: "rules" },
      { templateId: "systemCopyLikertAnswer" },
      { templateId: "systemCopyLikertHistory" },
      { templateId: "page" },
    ]

    expect(withoutSingletons(templates)).toEqual([{ templateId: "page" }])
  })
})
