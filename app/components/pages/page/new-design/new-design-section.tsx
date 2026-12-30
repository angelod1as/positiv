import { Suspense } from "react"
import { Await } from "react-router"
import type { PageSection } from "~/business/cms/page.schema"
import type { Rule } from "~/business/cms/rules.schema"
import type { Event } from "~types/database/entities.types"
import { NextEventsSectionSkeleton } from "../sections/next-events-section-skeleton"
import { About } from "./about"
import { Banner } from "./banner"
import { CallToAction } from "./call-to-action"
import { Chart } from "./chart"
import { Founders } from "./founders"
import { NextEvents } from "./next-events"
import { NoteSection } from "./note"
import { Picture } from "./picture"
import { Prose } from "./prose"
import { Rules } from "./rules"
import { Stats } from "./stats"
import { Steps } from "./steps"
import { SystemComponent } from "./system-component"
import { Testimonials } from "./testimonials"
import { Video } from "./video"

/**
 * The Section drawn in the new design. Undefined only for the placeholder of
 * an incomplete Section, which keeps today's.
 */
export const renderNewDesignSection = (
  section: PageSection,
  events: Promise<Event[] | undefined> | undefined,
  previousType: PageSection["_type"] | undefined,
  isLoggedIn: boolean,
  privateRules: Rule[] | null,
) => {
  switch (section._type) {
    case "nextEvents":
      return (
        <Suspense fallback={<NextEventsSectionSkeleton content={section} />}>
          <Await resolve={events}>
            {(resolvedEvents) =>
              resolvedEvents ? (
                <NextEvents content={section} events={resolvedEvents} />
              ) : null
            }
          </Await>
        </Suspense>
      )
    case "about":
      return <About content={section} />
    case "sideBySide":
      return (
        <Steps
          content={section}
          followsSideBySide={previousType === "sideBySide"}
        />
      )
    case "testimonials":
      return <Testimonials content={section} />
    case "feedback":
      return <CallToAction content={section} />
    case "ctaBanner":
      return <Banner content={section} isLoggedIn={isLoggedIn} />
    case "founders":
      return <Founders content={section} />
    case "richTextSection":
      return <Prose content={section} />
    case "imageSection":
      return <Picture content={section} />
    case "videoSection":
      return <Video content={section} />
    case "statsSection":
      return (
        <Stats
          content={section}
          followsText={previousType === "richTextSection"}
        />
      )
    case "chartSection":
      return (
        <Chart
          content={section}
          followsText={previousType === "richTextSection"}
        />
      )
    case "callout":
      return (
        <NoteSection
          content={section}
          followsCallout={previousType === "callout"}
        />
      )
    case "systemComponent":
      return <SystemComponent content={section} />
    case "rulesSection":
      return <Rules content={section} privateRules={privateRules} />
    default:
      return undefined
  }
}
