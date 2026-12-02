import { describe, expect, it } from "vitest"

import { schemaTypes } from "./schema-types"

describe("the Studio schema", () => {
  it("never tells an Editor that a field has no variables", () => {
    expect(JSON.stringify(schemaTypes)).not.toMatch(/sem variáveis/i)
  })
})
