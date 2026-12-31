# Design system: direction J, "Malha"

The source of truth for the new design (epic WEB-136). Read it before drawing
any screen or component of the new design. The tokens live in
[`app/app.css`](../app/app.css), in the block marked `NEW DESIGN`; change the
stylesheet and this page together.

Direction J was chosen by Julia and Angelo in WEB-137. Its reference page is
Angelo's private "Sistema J · Malha" artifact on claude.ai; this document
carries everything from it that the code needs.

## How it switches on

- Everything new applies only under `<html data-design="new">`, the hidden key
  from WEB-138: `?new_design=true` turns it on for that browser (cookie),
  `?new_design=false` turns it off. Without the key the site is exactly as
  before.
- The admin never gets the attribute. It joins the system last, in its own
  ticket.
- Screens are built straight in code from this system. No more prototypes.

## Light and dark

- The page follows the system's theme. The moon and sun button in the header
  stores a choice in the `theme` cookie (a year), and the server writes it to
  `<html data-theme="light|dark">`, so the first paint is right and nothing
  flashes. Without a choice, `data-theme` is absent and CSS follows
  `prefers-color-scheme`.
- Each color is one `light-dark(light, dark)` value. Dark is drawn on its own,
  never the light colors inverted (a test fails if one is).
- In components, use the Tailwind utilities below and they switch by
  themselves. For anything that must differ by theme, use the `dark:` variant:
  under the new design it matches the chosen dark theme, or the system's when
  nothing was chosen. Never read the theme in React to style: the server
  cannot know the system's theme, so React would render the wrong thing first.

## Colors

The page is white or black, the text one color. Brand color comes from the
texture and the gradient, never from text.

| Token | Utility | Light | Dark | Use |
|---|---|---|---|---|
| `--bg` | `bg-bg` | `#ffffff` | `#0b0b0b` | Page |
| `--ink` | `text-ink`, `border-ink` | `#111111` | `#f4f4f4` | Text, strong borders, the filled button |
| `--soft` | `text-soft` | `#4a4a4a` | `#b8b8b8` | Support text: dates, hints, closed states |
| `--card` | `bg-card` | `#f3f1f6` | `#1c1a20` | Card and step backgrounds |
| `--acc` | `bg-acc`, `outline-acc` | `#a100b5` | `#f09cf0` | Hover and keyboard focus only |
| `--on-acc` | `text-on-acc` | `#ffffff` | `#0b0b0b` | Text on the accent (hovered filled button) |
| `--danger` | `text-danger`, `border-danger` | `#c0104c` | `#ff7aa2` | Field errors |
| `--line` | `border-line` | `#767676` | `#8c8c8c` | Quiet dividers, disabled outlines |

Allowed pairs, all checked against WCAG AA by
[`app/design-tokens.test.ts`](../app/design-tokens.test.ts): `ink`, `soft` and
`danger` on `bg` and on `card`; `bg` on `ink`; `on-acc` on `acc`; `acc` on
`bg` and `card` (4.5:1, so a hovered link in it stays readable); `line` on
`bg` and `card` as a border (3:1). A new pair goes into that test first.

Today's shadcn variables (`--background`, `--primary`, `--muted-foreground`,
...) point at these under the new design, so current components follow until
each is redrawn. New code uses the names above, not the shadcn ones.

### Gradient and texture

- **Brand gradient** (`--gradient-brand`): the whole rainbow, in order
  `#17b38e`, `#3a6fc4`, `#6a3a99`, `#e2147f`, `#f36a47`, `#f2d21b`
  (`brand-green` ... `brand-yellow`). Same in light and dark. A brand surface
  only: never text, never a button fill.
- **Malha** (`--malha`): the manual's texture (`app/assets/brand/bg.webp`).
  Whole only on the cover, with white text. Elsewhere only in small pieces:
  the event date, the step number, the testimonial border.
- The only light effect is on the cover, following the mouse inside the
  texture, and on the one other big moment, the application sent (WEB-146),
  through the same `useCoverLight`. With reduced motion it stays still.

## Type

DM Sans Black (`font-dm font-black`) for headings, always lowercase on the
cover. Nunito (`font-nunito`) for text, never Light. The sizes are the ones
Julia approved: the site does not shout.

| Role | Utility | Size |
|---|---|---|
| Cover | `text-cover` | 44 to 76px |
| Section | `text-section` | 30 to 42px |
| Card title | `text-card-title` | 21 to 28px |
| Body | `text-body` | 17px |
| Support | `text-support` | 15 to 16px |
| Label | `text-label` + `uppercase font-bold` | 13px |

Under the new design the root is the browser's 16px (today's design keeps
20px), so `rem` follows the person's font size setting and these sizes read
as real pixels. `h1` and `h2` default to `text-section`, `h3` to
`text-card-title`; the cover sets `text-cover` itself.

## Space and shapes

- Space: Tailwind's own steps, 4px each: 4, 8, 12, 16, 24, 32, 48 are `1`,
  `2`, `3`, `4`, `6`, `8`, `12`. Between sections, `section` (48 to 88px):
  `py-section`, `gap-section`.
- Corners: `rounded-box` (6px) for checkboxes and the items of an open list,
  `rounded-field` (14px) for fields and step numbers,
  `rounded-card` (20px) for cards and events, `rounded-cover` (24 to 40px)
  for the cover, `rounded-full` for buttons.
- Touch targets are at least 44px (`size-11`, `min-h-11`).

## Components, as the system draws them

These are the decisions the tickets of the epic build. What is already built
is under [Built components](#built-components).

- **Buttons**: two kinds. Filled (`bg-ink text-bg`) for the screen's main
  action, one per block. Outlined (`border-2 border-ink`) for the rest. Hover
  fills with `acc`; keyboard focus adds an `acc` ring outside; disabled goes
  grey. On the texture, the button is white with black text.
- **Links in text**: bold and underlined, in the text color.
- **Application status**: plain text, never a button or a badge. "Open" in
  the text color, the rest in `soft`.
- **Event**: outlined card, the date in a texture piece on the left.
- **Step**: `card` background, the number in a texture square.
- **Testimonial**: a texture border, initial and age, no round avatar.
- **Call to action block**: outlined card, a section title, one filled button.
- **Menu** (WEB-175): the logo, then up to four main links in sight (Site
  Settings → Links principais) from 1024px up. A visitor gets one filled
  "Entrar" and a menu button; the menu holds the main links on smaller
  screens, the menu links (Links do menu) and the theme: Claro, Escuro,
  Sistema. Someone signed in gets one filled "Minha área" instead, a single
  menu with the greeting, Meus eventos, Minha conta, Novidades, Área admin,
  "Mais da Positiv" (the menu links), the theme and Sair. A dot on "Minha
  área" says there is news. On a phone the menu takes the screen under the
  bar; from 640px it drops below its button, outlined. It closes on Escape
  (focus back on its button), on a click outside and on leaving the page.
- **Card** (WEB-142): filled with `card` for steps and quiet groups, or
  outlined in `ink` for events and calls to action. No shadow, no thin grey
  border.
- **Dialog** (WEB-142): outlined in `ink` on the page color, a strip of the
  texture on top, the title in DM Sans Black and a round close button. The
  page behind fades into the page color, never blurs. A question that must be
  answered is a confirm dialog: it opens on the safe choice, and only its two
  buttons close it.
- **Menu of actions** (WEB-142): outlined in `ink` under its button, the
  highlighted item filled with `acc`, like an open select. The bar's own menu
  is WEB-175's, above.
- **Tabs** (WEB-142): a row of labels over a `line` divider; the chosen one in
  `ink` with a thick bar under it, the rest in `soft`.
- **Notice (toast)** (WEB-142): on the page color, outlined in `ink`
  (`danger` for an error), the icon in a texture square. It covers every
  `toast()` the site sends while the key is on.
- **Footer** (WEB-142): one `card` block with a texture strip on top: the logo
  and the footer text, then each link group of the Site Settings as a row (a
  label, then its links side by side; never four columns), then Instagram,
  Novidades and the Open Source line.
- **Forms**: the label always visible above the field, never only inside it.
  The error shows below, in text, saying what to do. Fields have an `ink`
  border; focus adds the `acc` ring; error turns the border `danger`.

## Built components

They live in `app/components/design/`, one file per component, and are seen
together at `/dev/design`: an internal page, only in development (like
`/dev/form-runtime`), that shows each component in light and dark side by
side, in every state. With the key off it only offers the link that turns it
on. A new component gets its place on that page in the same PR.

Today's screens still use `app/components/ui` and `atoms`; each screen's ticket
moves it to these.

### What they share

- Radix underneath for behavior and keyboard, the look all ours: no shadcn
  class, no shadcn variable (`--primary`, `--ring`, ...), only the tokens
  above.
- No `dark:`: the tokens switch by themselves. That is what lets `/dev/design`
  show both themes at once, a panel with `data-design="new"` and
  `data-theme` of its own.
- Keyboard focus is the page's own `acc` ring (`:focus-visible` in
  `app/app.css`); a component never draws another.
- Every target is at least 44px tall: the button itself, the whole row of a
  checkbox, radio option or switch, the field box.
- Motion only under `motion-safe:`: colors ease on hover, the button sinks a
  little on click, the check and the radio dot pop in. With reduced motion,
  nothing moves.
- Fields take `label`, `hint` and `error`. The label is always above (beside,
  for a checkbox or switch), the hint below the label, the error below the
  field, in `danger`, saying what to do. The control is described by the hint
  and the error, after any `aria-describedby` the caller gives, and is
  `aria-invalid` while there is an error.
- `cn` knows the text sizes above, so `text-body` and `text-ink` live side by
  side in it and a later size replaces an earlier one.
- The shared pieces are in `field.ts` (ids, ARIA, class names) and
  `field-shell.tsx` (label, hint, error).

### The components

| Component | File | Use |
|---|---|---|
| `Button` | `button.tsx` | `variant="filled"` (default) for the block's one main action, `"outlined"` for the rest. Hover fills with `acc`, disabled goes grey. `asChild` hands the look to a link, which cannot be disabled: leave the link out instead. `type` is `button` unless set. |
| `TextField` | `text-field.tsx` | One line of text. Takes every `input` prop. |
| `TextareaField` | `textarea-field.tsx` | Several lines; four rows by default, grows by hand. |
| `SelectField` | `select-field.tsx` | One choice from a list too long for radios. `options`, `placeholder`, and with `name` its value goes with the form. The open list highlights the option in `acc`. `container` renders the list somewhere other than the body. |
| `Checkbox` | `checkbox.tsx` | A yes or no sent with a form, or one of several choices. |
| `RadioGroup` | `radio-group.tsx` | One choice among a few, all in view. `options`; the arrow keys move the choice. |
| `Switch` | `switch.tsx` | On or off, applied at once. A choice that waits for a submit is a `Checkbox`. |
| `Card` | `card.tsx` | `variant="filled"` (default) or `"outlined"`. `asChild` hands the look to an `article`, a `li` or a link. |
| `Dialog` | `dialog.tsx` | `Dialog`, `DialogTrigger`, `DialogClose` and `DialogContent` with `title`, an optional `description` and the body. Escape, the close button and a click outside close it; the focus goes back to the trigger. `container` renders it somewhere other than the body. |
| `ConfirmDialog` | `confirm-dialog.tsx` | Asks before something that cannot be undone: `trigger`, `title`, `description`, `confirmLabel`, `cancelLabel` ("Cancelar" by default), `onConfirm`. An `alertdialog`, open on the safe choice. |
| `Menu` | `menu.tsx` | Actions behind a button: `trigger`, then `MenuItem`, `MenuLabel` and `MenuSeparator`. The arrows move, Enter acts, Escape closes. For links that lead somewhere, a list of links, not a menu. |
| `Tabs` | `tabs.tsx` | Views of one place: `label` names the list, `tabs` holds `value`, `label`, `content` and `disabled`. The arrows move and show each tab at once. |
| `Toaster` | `toaster.tsx` | Mounted once by `root.tsx` while the key is on, so every `toast.success`, `toast.error` and the others take the new look. Nothing to import in a screen. |

The footer is `app/components/organisms/footer/new-design-footer.tsx`, picked
by `Footer` while the key is on, as the header picks `NewDesignBar`.

### Forms of the runtime

Every form run through `FormRunner` on the Public Site follows the key by
itself (WEB-146): `root.tsx` hands `NewDesignContext`
(`app/lib/hooks/new-design-context.ts`, the same answer as `useNewDesign()`,
off in the admin) to the page, and `AllAtOnce`, `OneAtATime`, grids,
`FormProgress` and the Likert's review read it. Under it they draw the label
above, the help under it, the error below tied to the control, and one filled
button, and ask the renderer for `renderNewDesignQuestion` (`newDesign` in
its arguments), so a screen's own renderer that hands the rest on to
`renderQuestion` follows too. A screen picks nothing; `NewDesignAllAtOnce`
and `renderNewDesignQuestion` can still be passed directly.

The renderer draws every kind: text, e-mail, password, number, dates, long
text, select and the yes-or-no box in the field box; radios and checkboxes
as native inputs drawn like `RadioGroup` and `Checkbox`
(`new-design-choices.tsx`), so the arrows, Space and the Likert's number keys
keep working; chips as outlined pills, filled with `ink` when on; the Likert
and the rating as a five-point scale with its line, the key of each point
shown beside a fine pointer; the year as a select and its opt-out box; the
comment box under a choice. See them all at `/dev/form-runtime` with the key
on.

The sign-in, sign-up and password screens share
`app/components/organisms/auth-screen/new-design-auth-screen.tsx`: the title,
the intro, the form or message in an outlined card, then the links onward.

### Sanity pages

Every Section an Editor can place on a Page, and the Hero and Title that open
a Page, have a new-design version in `app/components/pages/page/new-design/`,
picked by `renderNewDesignSection` and `PageHeader` while the key is on. Each
sits in `Block`: the section space, one column, the title on its start.

- Running text (a Texto Section, a Callout's body, a bio, an intro) is never
  wider than `max-w-prose`, about 65 characters, and its links are bold.
- A Callout is a note on `card` with a strip of the texture down its side.
  The Editor's colour is kept in the content but not drawn, as on the steps:
  brand colour stays in the texture.
- Numbers and bars are in `ink`, never a brand colour; a chart's own palette
  stays, since a chart needs colours to tell its series apart.

## Rules

- Texture on the cover and in details only.
- One filled action per block; the rest is outlined or a link.
- Light only on the cover and the application sent.
- No gradient in text: titles and numbers stay in the text color.
- No loose heart or plus, neither as icon nor decoration: they are already in
  the logo.
- No black blocks in light mode: cards use `card`, not black.
- WCAG 2.2 AA in every ticket: keyboard, screen reader, 44px targets, 200%
  zoom.
- Motion is simple and fun (hover, click, section entry, confirmations). No
  loading screen, no hijacked scroll, no content that only appears animating,
  no animated title. With reduced motion, a plain fade or nothing.
- No illustration made by AI, ever.

### Avoid the "AI look"

From the WEB-118 decisions. None of these:

- Blue or indigo palettes, a blue-to-purple gradient on buttons, blurred
  purple blobs, grey-50 pages with white cards.
- Three identical cards in a row; an icon inside a circle; testimonials in
  cards with round avatars; accordions with a chevron.
- Everything centered; the same spacing and the same shadow everywhere; a thin
  grey border on every block.
- Frosted-glass navigation; modals over a blurred backdrop; a four-column
  footer.
- A badge above every heading; a fade-up on every block; hover that only
  scales 5%; counting numbers; typing titles.

Sources: sailop.com/blog/90-plus-ai-design-patterns-to-avoid-definitive-list
and paralect.com/blog/signs-of-ai-slop-in-design.

## Names

Tokens are named for their role, not their color: `ink`, not `black`;
`acc`, not `purple`. The brand stops are the exception, because they are the
manual's fixed colors. A new token gets a role name, a `light-dark()` value
under `[data-design="new"]`, a line in the table above and, if text sits on
it, a pair in the contrast test.
