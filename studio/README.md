# Positiv Studio

The Sanity Studio where Editors change the Public Site's content. It is its own
pnpm workspace package, deployed to Sanity's hosting at
<https://positiv.sanity.studio>, and never ships with the app — see
[Host the Sanity Studio as its own workspace package](../docs/architecture/decisions/20260924-host-the-sanity-studio-as-its-own-workspace-package.md).

- Project `8ojkallk`, datasets `production` and `development`, both public.
- Field titles and descriptions are in Brazilian Portuguese; schema names are
  in English.

Public Site content lives in Sanity; the Platform's own labels stay in
[`app/copy/`](../app/copy/README.md).

## How the app reads it

- **The app reads Sanity in `app/business/cms/`.** Every response is parsed by
  the zod contract in `*.schema.ts`, which mirrors the Studio schema.
- **`pnpm test:contract` reads the published `production` content** and checks
  it against that contract. Run it after changing a query or tightening the
  contract: content the new contract rejects takes the page down once the
  cache is cold. It only reads — never write to `production`.
- **Unit tests never call Sanity.** Pass a fake client to the loader, or build
  content from the committed `e2e/fixtures/*.json`.

## Layout

| Path                                | What it holds                                                                    |
| ----------------------------------- | -------------------------------------------------------------------------------- |
| `schemas/objects/rich-text.ts`      | Short Portable Text: paragraphs, bold, italic, links — subtitles, cards, bios    |
| `schemas/objects/long-rich-text.ts` | Long Portable Text: adds h2, h3, blockquote and lists — the Rich Text Section    |
| `schemas/objects/seo.ts`            | A Page's SEO: title, description, share image, noIndex                           |
| `schemas/objects/site-link.ts`      | A label and exactly one target, a Page or a URL — the Navigation and footer      |
| `schemas/documents/`                | `page`, `person`. Singletons: `homepage` (until `/` replaces it), `siteSettings`, `rules` |
| `schemas/page-header/`              | The three Page Header forms: Homepage Hero, Hero and Title                       |
| `schemas/sections/`                 | One object type per Section                                                      |
| `page-actions.ts`                   | Keeps the Page at `/` from being deleted or unpublished                          |
| `structure.ts`, `singletons.ts`     | The desk: both "Página inicial", "Páginas", "Configurações do site", "Pessoas"   |
| `seed/`                             | The development seed — see below                                                 |
| `fixtures/`                         | Generates the e2e fixtures from the seed — see below                             |
| `refresh-dev/`                      | Mirrors production into development — see below                                  |
| `migrations/`                       | One-shot content migrations, deleted after they run — usually just a README      |

A field's `validation` replaces the validation of the type it uses. A field
of type `richText` or `longRichText` that adds its own rule —
`rule.required()`, say — must chain `.custom(richTextProblem)` from
`rich-text.ts` or `.custom(contentProblem)` from `long-rich-text.ts`, or the
text's content rule stops running. `schemas/objects/rich-text-fields.test.ts`
walks every type in the schema and fails on such a field.

## Run it locally

Log in to the Sanity CLI once:

```bash
pnpm --filter studio exec sanity login
```

Then start the Studio at <http://localhost:3333>:

```bash
pnpm --filter studio dev
```

It opens `development` unless `SANITY_STUDIO_DATASET` says otherwise, and so
does every CLI command run without `--dataset`. To open `production`, which is
what Editors use and where a click publishes or deletes live content, ask for
it on purpose:

```bash
SANITY_STUDIO_DATASET=production pnpm --filter studio dev
```

The variable is inlined at build time: `pnpm --filter studio build` without it
builds a Studio that opens `development`.

`pnpm lint` and `pnpm test:unit` at the repository root cover the Studio as
well; inside it, `pnpm --filter studio lint`, `test` and `build` run each on
its own.

## Content

Sanity is the source of truth for the Public Site's content: Editors change it
in the Studio, and the repository keeps no copy of it — see
[No repository fallback for Public Site content](../docs/architecture/decisions/20260924-no-repository-fallback-for-public-site-content.md).

### Pages and their addresses

A Page's address is stored with its leading slash: `/` is the Homepage,
`/sobre` and `/sobre/equipe` are others. Its first segment may not be one of
`app/reserved-addresses.ts`, so a Page never shadows a Platform route. When a new
top-level route lands in `app/routes.ts`, add its segment there;
`app/reserved-addresses.test.ts` fails until you do. The list lives in the app
because it mirrors the app's routes; the Studio imports it across the workspace,
so keep that file free of imports or the Studio build starts pulling in app code.

The Homepage Hero and the Hero have the same fields today, on purpose: they
are different Page Header forms that render differently, and only the
Homepage Hero is allowed at `/`. Keep them as two types.

The Page at `/` always has the id `page-home`; the address rule ties the two
together. The Studio hides its delete and unpublish actions, but only the
Studio: the API and the CLI can still remove it.

### Site Settings

Site Settings hold the Navigation, the footer and the Notice, at the fixed id
`siteSettings`. Like the old homepage, the Studio keeps only publish, discard
changes and restore on it, so it cannot be deleted, duplicated or
unpublished from the desk.

Every link in the Navigation and the footer columns is a `siteLink`: a label
plus either a Page or a URL, never both. The URL, the social links and the
Desenvolvimento addresses use `hrefRule` from `rich-text.ts`, the same rule as
the rich text link: https or a path starting with `/`. The news dialog is not
here; it stays Platform code.

### Payment messages

Payment Messages hold the copy-paste WhatsApp message an admin sends with a
participant's payment link, at the fixed id `paymentMessages`. Like Site
Settings, the Studio keeps only publish, discard changes and restore, so it
cannot be deleted, duplicated or unpublished from the desk.

The message is a single plain-text field with Handlebars-style variables the
app interpolates on the server before the admin copies it: `{{link}}` (the
payment link), `{{data}}` (the due date), `{{nome}}` (the person), `{{evento}}`
(the event) and `{{formas}}` (the payment options and amounts). A custom
validation rule rejects any other `{{variable}}`. The app mirrors the field in
`app/business/cms/payment-messages.schema.ts` and falls back to a built-in
default (pinned to the seed) when the CMS is unavailable.

### Rules

The Rules hold every rule of the Positiv, at the fixed id `rules`, in three
lists: Regras Gerais, Acordos and Regras Privadas. Each rule is a Callout: a
text and a colour, with an optional emoji and title. Like Site Settings, the
Studio keeps only publish, discard changes and restore on it.
Regras Gerais and Acordos need at least one rule; Regras Privadas may stay
empty while they are written, and an empty part is left out wherever it would
show.

A Page shows one part through a Regras Section, which picks the part and may
carry its own optional title and subtitle, so the same part can be headed
differently on each Page. The rules themselves stay in the Rules, so editing
them changes every Page that shows them. A Section without a title shows its
rules with no heading. The application's Rules step heads each part with the
fixed names in `app/copy/rules.ts`.
The Page query joins Regras Gerais and Acordos into the snapshot. It never
reads the Regras Privadas: the Page loader reads them per request, only for a
signed-in visitor, so anyone else gets nothing of that Section.
`app/business/cms/pages-query.test.ts` fails if the site query mentions them.
For the same reason the Presentation preview shows the published Regras
Privadas: an edit to them appears only once it is published.

Step 1 of the event application shows all three parts, read through
`rulesCache`. Neither place keeps a copy in code: with no published Rules,
a Regras Section renders nothing and the application says the rules could
not be loaded.

The rules quiz is the **Teste** field of the Rules;
`app/copy/system/rules-quiz.ts` is what the app falls back to when it cannot
read it. A change to a rule that a question asks about needs the question
changed too.

### Pesquisa pós-festa

The **Pesquisa pós-festa** (`postEventSurvey`) holds the whole Post-event
Survey, the same for every event, in three parts:

- **Abertura** (`opening`), optional: a title and formatted text, the first
  screen of the survey, with a "Começar" button. Empty, the survey opens on
  the first question.
- **Perguntas** (`questions`): the questions and the **Blocos de texto**, in
  the order the person meets them. Each question has its text, an optional
  **Texto de apoio** (`description`, formatted text drawn under it, never an
  answer), the kind of answer — **Avaliação** (1 to 5, from "Muito ruim" to
  "Excelente"), **Likert** (the five labels of the Escala de Likert),
  **Escolha única**, **Escolhas múltiplas** or **Texto** — the options of a
  choice, whether the answer is required and, unless it is a text, whether it
  has a comment and whether the comment is required. Any combination holds; a
  new question starts with a comment that may be left blank. A Bloco de texto
  (`surveyTextBlock`) has an optional title and formatted text, read on a
  screen of its own; it asks nothing, so the admin results and their export
  never show it. The list needs at least one question.
- The texts of the survey screens, after the questions: the group notice, the
  refusals and the sent message — system copy (see below) joined to this
  document, so the survey is edited in one place.

Formatted text here is `longRichText`: paragraphs, headings, lists, bold,
italic and links.

Questions and options carry a hidden key generated on creation, like the
Likert statements: answers are stored against it, so rewording the text keeps
them attached. A change of meaning is a new question, as the list warns.
Hidden fields keep their values, so the app's `postEventSurveyQuery` reads
only what each kind uses. A Bloco de texto is read by its Sanity `_key`.

The app reads the published document through `postEventSurveyCache`, with no
copy of the questions in code; `pnpm test:contract` checks it. The page sits
behind a login, so it has no Presentation preview (see the system copy ADR
below). The seed carries the survey production was testing on 2026-12-22,
word for word, with an opening, two Blocos de texto and one Texto de apoio in
the spirit of the Google Form Positiv used before. The admin switch
**Pesquisa pós-festa** (`app_settings.survey_enabled`) starts off.

The texts lived under Sistema until WEB-161;
`migrations/survey-copy-into-survey` moves them into the survey, the text
before the questions into the Abertura, and deletes the old
`systemCopyPostEventSurvey` document. Until it runs in `production`, the site
shows their code copy, which is word for word what production had.

The survey's last section, **Suas respostas** (`/pesquisa/[evento]/respostas`),
holds the title, introduction and empty state of the page where a person reads
the answers they sent, in cards in the survey's order, opened from Minhas
festas and from the survey once it is answered. `migrations/survey-answers-copy`
writes those three texts to a dataset.

### Sistema (system copy)

The **Sistema** section holds the sentences a participant reads on Platform
pages, one singleton per area — so far **Escala de Likert**, the `likertScale`
document, which holds the statements too; **Entrar e criar conta**
(`systemCopyAuth`); **Conta** (`systemCopyAccount`); **Painel e candidatura**
(`systemCopyDashboard`); and **Textos compartilhados** (`systemCopyShared`). The
rules screens' texts follow the rules in the **Regras** document, and the
payment screens' follow the WhatsApp message in **Mensagens de pagamento**,
and the survey screens' follow the questions in **Pesquisa pós-festa**; all
three keep their own entry at the top of the sidebar rather than a second one
under Sistema. The feedback page, public, opens in Presentation too, and so
does the **Aviso +18** section, over the homepage: the question every public
page asks a signed-out visitor once per browser session. In the preview it
shows until the Editor answers yes in the framed page, then not again until
the browser closes. Inside, each section is
titled after its screen and shows its address — the Escala de Likert's are
**Afirmações** (`/conta/escala/responder`) and **Histórico** (`/dashboard/minhas-festas`, where the history now lives). The fields are generated from
`app/business/cms/system-copy-pages.ts`: each text in code becomes a field with
its Portuguese title, where on the screen it appears, plain, rich or long text
(the long one takes headings and lists, as the terms do), and the
`{{variables}}` it may use. An area without a document of its own gets a
system copy document; the texts shared by several pages will get a **Textos
compartilhados** document. Like the other singletons, only publish, discard
changes and restore are kept.

The site reads the published document with a 60-second cache and falls back to
the code copy in `app/copy/system/`, field by field, when Sanity is down, a text
is invalid or not written yet. The pages behind a login have no Presentation
preview: they need a Positiv login the preview frame cannot carry. The public
screens of **Entrar e criar conta** do: the document opens on them, and they
open it (see
[the ADR](../docs/architecture/decisions/20261202-system-copy-is-grouped-by-section-without-a-preview.md)).

The texts were first written by a one-shot migration, deleted once it had run
against `production` (see git history and `migrations/README.md`). A text added
in code later is written and published in the Studio: until `production` has
it, the site shows the code copy and `pnpm test:contract` fails. The Aviso +18
texts are the exception while `migrations/age-gate-copy` waits to run in
`production`, and so are the Pesquisa pós-festa texts while
`migrations/survey-copy-into-survey` does and the **Minhas festas** texts of
**Painel e candidatura** while `migrations/my-parties-copy` does, and the
**Suas respostas** texts while `migrations/survey-answers-copy` does: the
contract test lets them be missing until then.

### Development mirrors production

`development` is meant to look like production, so local development shows what
is live. It is a sandbox: break it freely, then restore the mirror with one
command.

```bash
pnpm --filter studio refresh-dev            # preview (dry run)
pnpm --filter studio refresh-dev --no-dry-run
```

`refresh-dev` exports `production` (read-only, assets included), deletes the
`development` documents production lacks — seed leftovers — so the result is a
true mirror, then imports with `createOrReplace`. Source and target are
hard-coded: it refuses to write anywhere but `development` and never writes
`production`. It dry-runs, printing the document counts, until you add
`--no-dry-run`, and it is idempotent. The orchestration is covered by
`refresh-dev/run.test.ts`.

It removes development-only assets too, for a true mirror, and computes the
delete list from a document list read just before the export — so a change
published to `production` mid-run is picked up only on the next refresh. If the
import fails partway, `development` keeps what was imported and its leftovers;
re-run to finish the mirror. It reuses the token `getCliClient` finds, so prefer
one without write access to `production` — the hard-coded target guards the code,
not a hand-edited script.

### Seed development (opt-in showcase)

The seed is an opt-in showcase, no longer a required step. Load it into
`development` when you want every Section type on screen — to try a migration,
say. `refresh-dev` undoes it.

```bash
pnpm --filter studio seed
```

It writes the Page at `/` with every Section type, `/sobre` with a Title,
`/sobre/equipe` with a Hero, the e2e test Page, two fictional People, and Site
Settings with a Navigation, a full footer and a Notice. It is idempotent —
fixed ids and `createOrReplace` — so run it as often as you like; it overwrites
those documents and nothing else. It refuses any dataset other than
`development`, whatever `SANITY_STUDIO_DATASET` says.

A ticket that adds a Section type or a field extends the seed in the same pull
request; `seed/seed.test.ts` validates every seeded document against the schema.

### The e2e test Page

The seed owns a dedicated Page at `/pagina-de-teste` (`page-e2e-test`,
`noIndex`), carrying every Section type and a fixed sentinel string. The e2e
suite asserts against it rather than against Editor-managed content, so deleting
or renaming a real Page never breaks the tests. It lives only in the seed and in
the generated fixtures — nothing writes it to `production` — and the offline e2e
mock serves it from the committed fixtures, never from a dataset.

`refresh-dev` deletes the `development` documents production lacks, so a mirror
drops the test Page from `development` until the seed is run again. The e2e suite
is unaffected either way: it reads the committed fixtures, not the dataset.

### Update the e2e fixtures

`e2e/fixtures/page-content.json` is a static fixture of the Page
content shape. It feeds the Page section component unit tests through
`app/test/page-content-fixture.ts`. It used to be regenerated from the
app's `homepageQuery`, but that query was removed with the `homepage`
document type (POS-589); edit the file by hand when the shape changes.

`e2e/fixtures/pages-snapshot.json` and `e2e/fixtures/site-settings.json` are the
two halves of the app's `siteSnapshotQuery` — every Page the seed writes and its
Site Settings. They are generated from the seed in code, with no network:

```bash
pnpm --filter studio fixtures
```

It resolves the seed documents through `siteSnapshotQuery` with groq-js —
Person references expanded, image URLs and dimensions built from a fixed stub —
and writes both files. `fixtures/fixtures.test.ts` fails when the committed
fixtures drift from the seed, so regenerate and commit them whenever
`seed/seed.ts` changes.

## Deploy

A merge to `main` deploys the Studio from `.github/workflows/production.yml`
(the `deploy-studio` job), authenticated by the `SANITY_AUTH_TOKEN` repository
secret. The job sets `SANITY_STUDIO_DATASET=production`, so the deployed Studio
opens `production`, and `SANITY_STUDIO_PREVIEW_ORIGIN=https://www.positivparty.com`,
so the Presentation tool frames the live site instead of `localhost:5173`. Both
are `SANITY_STUDIO_*` values inlined at build time, so they belong in this CI
job — the one that builds the hosted Studio — not in Coolify, which never builds
it. `scripts/production-workflow.test.ts` fails if either goes missing. Nobody
needs to deploy by hand.

The Studio and the app deploy separately, so the Studio's schema is live
minutes before or after the app that reads it. A new Section type can reach
Editors before the app knows it, and the app's contract rejects a Page holding
a Section it does not know: publish a Page using the new type only once the
production deploy of the app is green.

## Change the schema

Adding a field or a new Section type is one pull request. Renaming or removing
a field is not: it follows
[Sanity schema changes follow expand/contract](../docs/architecture/decisions/20260924-sanity-schema-changes-follow-expand-contract.md).

1. Add the new field beside the old one; deploy the Studio.
2. Migrate existing content with a script in [`migrations/`](./migrations/),
   on `development` first, then on `production`. Delete the script once it has
   run on `production` — git history, not the tree, is the record. See
   [`migrations/README.md`](./migrations/README.md).
3. Deploy the app reading the new field.
4. Remove the old field in a later pull request.

Every validation rule has a test that feeds it a bad value; `test/validate.ts`
runs Sanity's own validator the way the Studio does.
