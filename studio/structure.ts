import { BillIcon } from "@sanity/icons/Bill"
import { BookIcon } from "@sanity/icons/Book"
import { ClipboardIcon } from "@sanity/icons/Clipboard"
import { CogIcon } from "@sanity/icons/Cog"
import { DocumentsIcon } from "@sanity/icons/Documents"
import { EnvelopeIcon } from "@sanity/icons/Envelope"
import { HomeIcon } from "@sanity/icons/Home"
import { TextIcon } from "@sanity/icons/Text"
import type {
  ListItemBuilder,
  StructureBuilder,
  StructureResolver,
} from "sanity/structure"

import {
  SYSTEM_COPY_AREAS,
  type SystemCopyPage,
} from "../app/business/cms/system-copy-pages"
import { HOMEPAGE_PAGE_ID } from "./schemas/documents/page"
import {
  EMAIL_TEMPLATES_ID,
  LIKERT_SCALE_ID,
  PAYMENT_MESSAGES_ID,
  RULES_ID,
  SITE_SETTINGS_ID,
} from "./singletons"

const systemCopyPageItem = (S: StructureBuilder, page: SystemCopyPage) =>
  S.listItem()
    .title(page.title)
    .id(page.documentId)
    .icon(TextIcon)
    .child(
      S.document()
        .schemaType(page.documentId)
        .documentId(page.documentId)
        .title(page.title),
    )

// The content an area already had before its page texts, listed first.
const areaContent = (S: StructureBuilder): Record<string, ListItemBuilder[]> => ({
  likert: [
    S.listItem()
      .title("Afirmações")
      .id(LIKERT_SCALE_ID)
      .icon(ClipboardIcon)
      .child(
        S.document()
          .schemaType("likertScale")
          .documentId(LIKERT_SCALE_ID)
          .title("Afirmações"),
      ),
  ],
})

export const structure: StructureResolver = (S) =>
  S.list()
    .title("Conteúdo")
    .items([
      S.listItem()
        .title("Página inicial")
        .id(HOMEPAGE_PAGE_ID)
        .icon(HomeIcon)
        .child(
          S.document()
            .schemaType("page")
            .documentId(HOMEPAGE_PAGE_ID)
            .title("Página inicial"),
        ),
      S.documentTypeListItem("page").title("Páginas").icon(DocumentsIcon),
      S.divider(),
      S.listItem()
        .title("Configurações do site")
        .id(SITE_SETTINGS_ID)
        .icon(CogIcon)
        .child(
          S.document()
            .schemaType("siteSettings")
            .documentId(SITE_SETTINGS_ID)
            .title("Configurações do site"),
        ),
      S.listItem()
        .title("Mensagens de pagamento")
        .id(PAYMENT_MESSAGES_ID)
        .icon(BillIcon)
        .child(
          S.document()
            .schemaType("paymentMessages")
            .documentId(PAYMENT_MESSAGES_ID)
            .title("Mensagens de pagamento"),
        ),
      S.listItem()
        .title("E-mails")
        .id(EMAIL_TEMPLATES_ID)
        .icon(EnvelopeIcon)
        .child(
          S.document()
            .schemaType("emailTemplates")
            .documentId(EMAIL_TEMPLATES_ID)
            .title("E-mails"),
        ),
      S.listItem()
        .title("Regras")
        .id(RULES_ID)
        .icon(BookIcon)
        .child(
          S.document()
            .schemaType("rules")
            .documentId(RULES_ID)
            .title("Regras"),
        ),
      S.listItem()
        .title("Sistema")
        .id("sistema")
        .icon(TextIcon)
        .child(
          S.list()
            .title("Sistema")
            .items(
              SYSTEM_COPY_AREAS.map((area) =>
                S.listItem()
                  .title(area.title)
                  .id(area.id)
                  .icon(DocumentsIcon)
                  .child(
                    S.list()
                      .title(area.title)
                      .items([
                        ...(areaContent(S)[area.id] ?? []),
                        ...area.pages.map((page) => systemCopyPageItem(S, page)),
                      ]),
                  ),
              ),
            ),
        ),
      S.divider(),
      S.documentTypeListItem("person").title("Pessoas"),
    ])
