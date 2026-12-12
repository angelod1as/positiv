# Positiv

Positiv runs events: people apply, get invited, pay and attend. The product is
split into a Public Site that Editors shape through a CMS and a Platform that
holds the event business itself.

## Language

### The two halves

**Public Site**:
The marketing and editorial part of Positiv — the homepage now, content pages
later — whose content Editors own and change without a deploy.
_Avoid_: Website, landing, marketing site

**Platform**:
The part of Positiv built around its own data — events, applications,
payments, profiles, admin. A page belongs to the Platform when its content
comes from Platform data, even if anyone can see it.
_Avoid_: App, system, backoffice

**Editor**:
A person who changes Public Site content. Not necessarily technical, and not
the same as a Platform admin.
_Avoid_: Admin, author, content manager

### Public Site content

**Page**:
A Public Site document addressed by a URL, opened by a Page Header and made of
an ordered list of Sections. Its address is unique, may be nested
(`/sobre/equipe`), and its first segment never matches a Platform route. The
**Homepage** is the Page whose address is `/`.
_Avoid_: Landing, screen

**Page Header**:
The one element that opens every Page and carries its main title. It is not a
Section: a Page has exactly one, and no Section repeats its role. It takes one
of three forms: the **Homepage Hero**, only ever on the Homepage; the **Hero**,
a lesser version for other Pages; or a plain **Title**.
_Avoid_: Hero (as the general term), title section

**Section**:
A self-contained block of a Page — the about section, the testimonials, a run
of formatted text. Each kind of Section can appear on any Page, in any order,
and most can repeat.
_Avoid_: Block, module, component, slice

**Site Settings**:
The Public Site values that belong to no single Page — the Navigation, the
footer, the Notice — edited once and shown everywhere, Platform pages included.
_Avoid_: Global config, settings (alone)

**Navigation**:
The ordered links Editors place in the header, each pointing to a Page or to
any URL. The Platform's own buttons — log in, dashboard, account — are not
part of it.
_Avoid_: Menu

**Notice**:
A short message shown across the top of every page until the visitor dismisses
it. A new Notice shows again to everyone. When the editorial system is
unreachable, a fixed Notice says so and cannot be dismissed.
_Avoid_: Banner, warning, alert

**Embedded Section**:
A Section whose wording belongs to Editors but whose data comes from the
Platform. The Editor places and configures it; the Platform fills it. Next
Events is the first one.
_Avoid_: Dynamic section, widget

**Email Template**:
The wording of a transactional email that Editors own — the subject, the
heading, the body and, where the email has them, the button label and closing —
with the data filled in by the Platform, like an Embedded Section. The HTML
layout, the footer and every value stay in code; Editors change only the text.
The payment-link, application, payment-confirmed, payment-refund and
survey-invite emails all have one.
_Avoid_: mail template (as the HTML), transactional template, email layout

**Person**:
Someone the Public Site presents in their own right — today the founders,
later an author. Written once and shown wherever a Page refers to them, as a
card with what Editors wrote about them; a Person has no page of their own.
Unrelated to the Platform's participant profiles.
_Avoid_: Profile, founder (as a type), author (as a type), team member

**Testimonial**:
A quote shown inside a testimonials Section, attributed by name only. Its
author is never a Person and exists nowhere else.
_Avoid_: Review, quote

### Access

**Role**:
A named set of Permissions a person holds on the Platform — today Admin and
Staff. Assigned only by whoever runs the Platform, never by the person or
through the Platform itself. Says who someone is, never what they may do.
_Avoid_: Group, user type, profile type

**Permission**:
One thing a person may do on the Platform, such as managing events or applying
to an event directly. Roles grant Permissions, and every access decision asks
for a Permission, never for a Role.
_Avoid_: Right, privilege, scope, capability

**Admin**:
The Role that holds every Permission: runs events, participants, payments and
the newsletter, enters the admin panel and receives admin notifications.
_Avoid_: Administrator, superuser, Editor (who changes Public Site content)

**Staff**:
The Role for people who work at events. A Staff may apply to an event
directly, skipping the usual application, and holds nothing else.
_Avoid_: Crew, team member, volunteer

### Participants

**Veteran**:
A person who has been to a Positiv: marked as such once they attend an event,
or by an Admin by hand. Only an Admin takes it away. The date someone became a
Veteran follows the mark — the start of the event they attended, the moment an
Admin marked them, and none once unmarked.
_Avoid_: Returning participant, regular

**Post-event Survey**:
The questions a person who attended an event answers about it afterwards —
one list for every event, written by the partners in the Studio. Each
question has a fixed key, so rewording it keeps its answers; a change of
meaning is a new question. Not the site feedback form at `/feedback`, which
is about the site.
_Avoid_: Feedback form, Google Form, questionnaire

**Survey Invite**:
The personal link that takes one person to the Post-event Survey of one
event, without signing in, sent by e-mail once per person and event and good
for five days. While the survey switch is off, an Admin can send one to
themselves as a test, which never counts as the real one.
_Avoid_: Survey token, survey link (as the record)
