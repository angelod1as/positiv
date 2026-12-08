import { describe, expect, it } from "vitest"
import { pagesQuery } from "./pages-query"
import { rulesQuery } from "./rules-query"
import { siteSnapshotQuery } from "./site-snapshot-query"

describe("pagesQuery", () => {
  it("joins the public part a Regras Section picked from the Rules", () => {
    expect(pagesQuery).toContain(
      'part == "generalRules" => *[_id == "rules"][0].generalRules',
    )
    expect(pagesQuery).toContain(
      'part == "agreements" => *[_id == "rules"][0].agreements',
    )
  })

  it("reads the title and subtitle the Editor wrote on the Regras Section", () => {
    expect(pagesQuery).toMatch(
      /_type == "rulesSection" => \{\s*part,\s*title,\s*subtitle,/,
    )
  })

  it("reads the title, link and description of a Vídeo Section", () => {
    expect(pagesQuery).toMatch(
      /_type == "videoSection" => \{ title, videoUrl, videoTitle \}/,
    )
  })

  it("reads the address of the Page a Botão leads to, in every text that holds one", () => {
    const resolved =
      /body\[\]\{\s*\.\.\.,\s*_type == "textButton" => \{ "page": page->\{ address \} \}\s*\}/g

    // A Callout, the Callouts of a Lado-a-lado, a Texto Section, and the
    // Callout rules of both parts a Regras Section may show.
    expect(pagesQuery.match(resolved)).toHaveLength(5)
    // A Callout rule, read by the Regras Section and by the rules pages.
    expect(rulesQuery).toMatch(resolved)
  })

  // The snapshot is cached for every visitor and, in draft mode, sent to the
  // browser: the Regras Privadas are read per request, only for a signed-in
  // visitor.
  it("never reads the Regras Privadas", () => {
    expect(siteSnapshotQuery).not.toContain("privateRules")
  })
})
