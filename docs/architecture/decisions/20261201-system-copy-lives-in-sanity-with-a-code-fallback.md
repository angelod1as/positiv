# System copy lives in Sanity, with a code fallback

- Status: accepted
- Date: 2026-12-01
- Tags: architecture, cms, copy, reliability

> **Amended (WEB-104).** The "one document per page" and "previewed in
> Presentation" points are replaced by
> [System copy is grouped by section, without a preview](./20261202-system-copy-is-grouped-by-section-without-a-preview.md).

## Context

Every sentence the Platform shows a participant — the intro before the Likert
statements, an empty history, an error message — lives in `app/copy/`, so
changing a comma takes a pull request. The Editors want to reword these
sentences themselves, as they already do the emails
([Email copy lives in Sanity](./20261018-email-copy-lives-in-sanity.md)). The
decisions behind this are in WEB-96; WEB-102 builds the mechanism on the Likert
page, and WEB-103 extends it to the other pages.

## Decision

**Sentences move to Sanity; labels stay in code.** Intros and explanations,
notices and empty states, error and success messages and dialogs go to the
Studio. Buttons, labels, statuses, column names, plurals, dates, technical
errors and browser titles stay in `app/copy/`. The admin area stays in code.

- **One document per page, in a "Sistema" section.** Each page (URL) has a
  singleton document; a "Compartilhado" document will hold the sentences that
  appear on several pages.
- **The fields are generated from code.** A system copy page
  (`app/business/cms/system-copy-pages.ts`) lists, for each text, its Portuguese
  title, a description of where it appears, its format and the `{{variables}}`
  it may use. The Studio schema, the zod contract and the migration are all
  generated from that list, and a test fails if a text in code has no title.
- **Plain or rich.** A text with formatting in code becomes rich text in the
  Studio (bold, italic, links); the rest is plain text. Variables use the shared
  `{{variable}}` syntax, validated on publish.
- **Sanity is the source; code keeps the fallback.** The migration copies the
  current code texts into Sanity, only where a document does not exist yet.
  From then on a text is changed in the Studio. The code copy in
  `app/copy/system/` is what the page shows when Sanity is down, slow (2s) or
  publishes a field the contract rejects — field by field, so one bad text never
  takes the others down. The page never fails because of its copy.
- **Its own cached read, per page.** 60 seconds, stale on failure, like the
  emails: never part of the site snapshot every page pays for.
- **Previewed in Presentation.** In draft mode the loader reads the draft and
  the browser follows it live. Pages behind a login get a "prévia de textos"
  (`/previa/textos/<page>`) showing each text under its Studio title; the Likert
  page also gets its real answer screen with a sample participant. Both exist
  only in draft mode.

## Consequences

### Positive

- Editors reword participant-facing sentences without a deploy, and see the
  change in the preview before publishing.
- A Sanity outage or a bad publish degrades to the code copy, never to an error.
- Adding a page is adding a system copy page and wiring its screens: the Studio
  document, contract and migration follow.

### Negative

- Two copies of each sentence exist: the Sanity document and the code fallback.
  After the migration they drift on purpose; the fallback is only a safety net.
- Unit and e2e tests check the code copy, so they do not prove what production
  shows. `pnpm test:contract` covers the published content instead.

### Neutral

- Labels, plurals and dates stay in code, written as before.

## Alternatives Considered

1. **No code fallback, like the Public Site Pages**
   - Pros: one source, no drift.
   - Cons: a Platform page — the Likert answer screen, an application — would
     break during an outage. These pages must keep working.

2. **One document for all system copy**
   - Pros: one sidebar entry, one fetch.
   - Cons: a single huge form for Editors, and one invalid text would sit next
     to every other page's. One document per page matches how Editors think.

3. **Fold system copy into the site snapshot**
   - Pros: one cache.
   - Cons: every page load would pay for copy only a few pages read.

## References

- [Email copy lives in Sanity](./20261018-email-copy-lives-in-sanity.md)
- [Transactional email copy falls back to code when Sanity is down](./20261018-transactional-email-copy-falls-back-to-code.md)
- [WEB-96: the decisions](https://partypositiv.atlassian.net/browse/WEB-96)
- [WEB-102: the mechanism, on the Likert page](https://partypositiv.atlassian.net/browse/WEB-102)
