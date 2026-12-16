import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog"
import { useState } from "react"
import { useFetcher, useLocation } from "react-router"
import { fallbackSystemCopy } from "~/business/cms/system-copy"
import { sharedSystemCopyPage } from "~/business/cms/system-copy-pages"
import type { LoadedSystemCopy } from "~/business/cms/system-copy.server"
import { Button } from "~/components/atoms/button/button"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import { buttonVariants } from "~/components/ui/button-variants"
import { ageGateCopy } from "~/copy/layout"
import paths from "~/lib/paths"
import { AGE_GATE_EXIT_URL, isAgeGateExempt } from "./age-gate-config"

type Copy = LoadedSystemCopy<keyof typeof sharedSystemCopyPage.fields>

type AgeGateProps = {
  signedIn: boolean
  /** The browser answered yes earlier in this session. */
  confirmed: boolean
  /** The texts the root loader read; the code copy where none were read. */
  copy: Copy | null
}

export function AgeGate({ signedIn, confirmed, copy }: AgeGateProps) {
  const { pathname } = useLocation()
  if (signedIn || confirmed || isAgeGateExempt(pathname)) return null
  return (
    <AgeGateDialog
      loaded={
        copy ?? { copy: fallbackSystemCopy(sharedSystemCopyPage), live: null }
      }
    />
  )
}

function AgeGateDialog({ loaded }: { loaded: Copy }) {
  const { pathname, search } = useLocation()
  const fetcher = useFetcher()
  const { copy, live } = useSystemCopy(sharedSystemCopyPage, loaded)
  // Once they say yes the page is theirs, without waiting for the round trip.
  // The dialog closes rather than unmounts, so the fetcher sees it through.
  const [answered, setAnswered] = useState(false)

  // Radix's own portal renders nothing on the server, which would flash the
  // page before the question. Without it, the question is in the first HTML.
  return (
    <AlertDialogPrimitive.Root open={!answered}>
      {live}
      <AlertDialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-black/90" />
      <AlertDialogPrimitive.Content
        className="bg-background fixed top-[50%] left-[50%] z-[60] grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-lg border p-6 shadow-lg sm:max-w-md"
        onEscapeKeyDown={(event) => event.preventDefault()}
      >
        <div className="flex flex-col gap-2 text-center">
          <AlertDialogPrimitive.Title className="text-lg font-semibold">
            <SystemCopy inline value={copy.ageGateTitle} />
          </AlertDialogPrimitive.Title>
          <AlertDialogPrimitive.Description asChild>
            <div className="text-muted-foreground">
              <SystemCopy value={copy.ageGateQuestion} />
            </div>
          </AlertDialogPrimitive.Description>
        </div>
        <fetcher.Form
          method="post"
          action={paths.root.AGE_CONFIRM_COMMIT}
          className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center"
          onSubmit={() => setAnswered(true)}
        >
          <input type="hidden" name="redirectTo" value={`${pathname}${search}`} />
          <a
            href={AGE_GATE_EXIT_URL}
            rel="noreferrer"
            className={buttonVariants({ variant: "outline" })}
          >
            {ageGateCopy.no}
          </a>
          <Button type="submit">{ageGateCopy.yes}</Button>
        </fetcher.Form>
      </AlertDialogPrimitive.Content>
    </AlertDialogPrimitive.Root>
  )
}
