import { Fragment } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog"
import {
  Dialog as NewDesignDialog,
  DialogContent as NewDesignDialogContent,
  DialogTrigger as NewDesignDialogTrigger,
} from "~/components/design/dialog"
import { likertCopy } from "~/copy/forms"
import { useNewDesignContext } from "~/lib/hooks/new-design-context"

const copy = likertCopy.keyboard

const kbdClassName =
  "rounded border border-muted-foreground/40 px-1.5 font-mono text-xs"

function Shortcuts({ newDesign }: { newDesign: boolean }) {
  return copy.groups.map((group) => (
    <section key={group.title} className="flex flex-col gap-2">
      <h3 className={newDesign ? "text-body" : "text-base font-semibold"}>
        {group.title}
      </h3>
      <dl
        className={
          newDesign
            ? "grid grid-cols-[11rem_1fr] gap-x-4 gap-y-2 text-support"
            : "grid grid-cols-[11rem_1fr] gap-x-4 gap-y-2 text-sm"
        }
      >
        {group.shortcuts.map((shortcut) => (
          <Fragment key={shortcut.action + shortcut.keys.join()}>
            <dt className="flex flex-wrap items-center gap-1">
              {shortcut.keys.map((key, index) => (
                <Fragment key={key}>
                  {index > 0 && shortcut.keys.length === 2 ? (
                    <span
                      className={
                        newDesign ? "text-soft" : "text-muted-foreground"
                      }
                    >
                      {copy.or}
                    </span>
                  ) : null}
                  <kbd
                    className={
                      newDesign
                        ? "rounded-box border-2 border-line px-1.5 font-mono text-xs"
                        : kbdClassName
                    }
                  >
                    {key}
                  </kbd>
                </Fragment>
              ))}
            </dt>
            <dd>{shortcut.action}</dd>
          </Fragment>
        ))}
      </dl>
    </section>
  ))
}

export function LikertKeyboardHelp() {
  const newDesign = useNewDesignContext()

  if (newDesign) {
    return (
      <NewDesignDialog>
        <NewDesignDialogTrigger className="hidden min-h-11 cursor-pointer font-bold text-ink underline underline-offset-3 hover:text-acc motion-safe:transition-colors pointer-fine:inline">
          {copy.open}
        </NewDesignDialogTrigger>
        <NewDesignDialogContent title={copy.title} description={copy.description}>
          <Shortcuts newDesign />
        </NewDesignDialogContent>
      </NewDesignDialog>
    )
  }

  return (
    <Dialog>
      <DialogTrigger className="hidden cursor-pointer text-red pointer-fine:inline underline underline-offset-3 transition-colors duration-150 hover:text-purple">
        {copy.open}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        <Shortcuts newDesign={false} />
      </DialogContent>
    </Dialog>
  )
}
