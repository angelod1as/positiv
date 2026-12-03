# System copy is grouped by section, without a preview

- Status: accepted
- Date: 2026-12-02
- Tags: architecture, cms, copy

## Context

[System copy lives in Sanity, with a code fallback](./20261201-system-copy-lives-in-sanity-with-a-code-fallback.md)
gave each page a document in "Sistema" and a Presentation preview: a "prévia
de textos" listing every text, plus a sample answer screen for the Likert. In
use (WEB-104) both were wrong. The Escala de Likert showed up twice in the
sidebar, once for its statements and once for its texts, and the text preview
showed the texts away from the page they belong to. The real pages cannot be
previewed instead: they need a Positiv login, and the Presentation frame on
`positiv.sanity.studio` cannot carry the `positivparty.com` session cookie.

## Decision

This replaces the "one document per page" and "previewed in Presentation"
points of the earlier decision; the rest stands.

- **One document per area, split into sections.** A system copy page declares
  sections, each titled after its screen and showing the screen's address; every
  field names its section and says where on the screen it appears.
- **Texts join a document the area already has.** The Escala de Likert texts
  live in the `likertScale` document, beside the statements: "Afirmações"
  (`/conta/escala/responder`) and "Histórico" (`/conta/escala`). An area without
  a document gets its own system copy document in Sistema. The texts shared by
  several pages get a "Textos compartilhados" document there.
- **No preview for internal pages.** The text preview and the sample screens
  are gone. A page gets a preview again when it needs one.
- **A text not written yet falls back quietly.** Until the migration fills a
  document that predates its texts, a missing text shows the code copy without
  being reported as invalid. The migration only sets missing fields, on the
  published document and its draft.

## Consequences

### Positive

- One sidebar entry per area, and each text says where it appears.
- No preview routes or sample data to keep in step with the real pages.

### Negative

- Editors publish system copy without seeing it on the page; they check the
  site after the cache refreshes (about a minute).

## Alternatives Considered

1. **Preview the real pages, logged in**
   - Pros: the true page, with click-to-edit.
   - Cons: needs the Studio served from `positivparty.com` (it is on
     `sanity.studio`) or a `SameSite=None` session cookie, which weakens CSRF
     protection and Safari blocks anyway. Works today only locally, where the
     Studio and the site share `localhost`.

2. **A document per page**
   - Pros: matches URLs one to one.
   - Cons: the Escala de Likert would still be split between its statements and
     its texts.

## References

- [System copy lives in Sanity, with a code fallback](./20261201-system-copy-lives-in-sanity-with-a-code-fallback.md)
- [WEB-104](https://partypositiv.atlassian.net/browse/WEB-104)
