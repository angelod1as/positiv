import { BillIcon } from "@sanity/icons/Bill"
import { BookIcon } from "@sanity/icons/Book"
import { CogIcon } from "@sanity/icons/Cog"
import { CommentIcon } from "@sanity/icons/Comment"
import { DocumentsIcon } from "@sanity/icons/Documents"
import { EnvelopeIcon } from "@sanity/icons/Envelope"
import { HomeIcon } from "@sanity/icons/Home"
import { TextIcon } from "@sanity/icons/Text"
import type { StructureResolver } from "sanity/structure"

import { SYSTEM_COPY_PAGES } from "../app/business/cms/system-copy-pages"
import { HOMEPAGE_PAGE_ID } from "./schemas/documents/page"
import {
  EMAIL_TEMPLATES_ID,
  PAYMENT_MESSAGES_ID,
  POST_EVENT_SURVEY_ID,
  RULES_ID,
  SITE_SETTINGS_ID,
} from "./singletons"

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
        .title("Pesquisa pós-festa")
        .id(POST_EVENT_SURVEY_ID)
        .icon(CommentIcon)
        .child(
          S.document()
            .schemaType("postEventSurvey")
            .documentId(POST_EVENT_SURVEY_ID)
            .title("Pesquisa pós-festa"),
        ),
      S.listItem()
        .title("Sistema")
        .id("sistema")
        .icon(TextIcon)
        .child(
          S.list()
            .title("Sistema")
            .items(
              // A page whose texts join a document with its own entry above
              // (the Regras, the Mensagens de pagamento, the Pesquisa
              // pós-festa) is edited there, not listed twice.
              SYSTEM_COPY_PAGES.filter(
                (page) =>
                  page.documentId !== RULES_ID &&
                  page.documentId !== PAYMENT_MESSAGES_ID &&
                  page.documentId !== POST_EVENT_SURVEY_ID,
              ).map((page) =>
                S.listItem()
                  .title(page.title)
                  .id(page.documentId)
                  .icon(TextIcon)
                  .child(
                    S.document()
                      .schemaType(page.documentType ?? page.documentId)
                      .documentId(page.documentId)
                      .title(page.title),
                  ),
              ),
            ),
        ),
      S.divider(),
      S.documentTypeListItem("person").title("Pessoas"),
    ])
