import { Suspense } from "react"
import { Await } from "react-router"
import type { PageSection } from "~/business/cms/page.schema"
import type { Event } from "~types/database/entities.types"
import { NextEventsSectionSkeleton } from "../sections/next-events-section-skeleton"
import { About } from "./about"
import { CallToAction } from "./call-to-action"
import { NextEvents } from "./next-events"
import { Steps } from "./steps"
import { Testimonials } from "./testimonials"

/**
 * The Section drawn in the new design, for the types that have one so far.
 * Undefined for the rest, which keep today's component, on today's tokens
 * pointed at the new colours.
 */
export const renderNewDesignSection = (
  section: PageSection,
  events: Promise<Event[] | undefined> | undefined,
  previousType: PageSection["_type"] | undefined,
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
    default:
      return undefined
  }
}
