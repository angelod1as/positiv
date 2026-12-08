import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "~/components/ui/card"
import type { PageContent } from "~/business/cms/content.schema"
import { SectionTitle } from "./section-title"
import { Section } from "../section/section"

const EventCardSkeleton = () => {
  return (
    <Card className="flex flex-col text-center flex-1 max-w-md md:flex-none md:w-[calc((100%-2rem)/3)] lg:w-[calc((100%-4rem)/3)] animate-pulse">
      <CardHeader>
        {/* Emoji placeholder */}
        <div className="w-16 h-16 bg-gray-300 dark:bg-gray-600 rounded-full mx-auto mb-4" />
        {/* Title placeholder */}
        <CardTitle>
          <div className="h-6 bg-gray-300 dark:bg-gray-600 rounded w-3/4 mx-auto" />
        </CardTitle>
        {/* Date/time placeholder */}
        <CardDescription>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mx-auto mt-2" />
        </CardDescription>
      </CardHeader>
      <CardFooter className="flex flex-col gap-2 mt-auto">
        {/* Status text placeholder */}
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3 mx-auto" />
        {/* Button placeholder */}
        <div className="h-10 bg-gray-300 dark:bg-gray-600 rounded w-full" />
      </CardFooter>
    </Card>
  )
}

type NextEventsSectionSkeletonProps = {
  content: PageContent["nextEvents"]
}

export const NextEventsSectionSkeleton = ({
  content,
}: NextEventsSectionSkeletonProps) => {
  return (
    <Section>
      <div className="px-4 md:px-6">
        <div className="flex flex-col items-center justify-center space-y-4">
          <SectionTitle subtitle={content.subtitle}>
            {content.title}
          </SectionTitle>

          <div
            className="flex flex-col md:flex-row md:flex-wrap md:w-full md:max-w-[88rem] gap-8 md:gap-4 lg:gap-8 items-stretch justify-center"
            data-testid="homepage-next-events-skeleton"
            aria-busy="true"
            aria-live="polite"
          >
            <EventCardSkeleton />
            <EventCardSkeleton />
            <EventCardSkeleton />
          </div>

          {/* CTA button placeholder */}
          <div className="h-10 bg-gray-300 dark:bg-gray-600 rounded w-48 animate-pulse" />
        </div>
      </div>
    </Section>
  )
}
