import { useNavigate } from "react-router"
import { Button } from "~/components/atoms/button/button"
import { fallbackSystemCopy, type SystemText } from "~/business/cms/system-copy"
import { sharedSystemCopyPage } from "~/business/cms/system-copy-pages"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { emailConfirmationCopy } from "~/copy/account"
import paths from "~/lib/paths"

type EmailConfirmationModalProps = { title?: SystemText; message?: SystemText }

export const EmailConfirmationModal = ({
  title = fallbackSystemCopy(sharedSystemCopyPage).emailsCheckTitle,
  message = fallbackSystemCopy(sharedSystemCopyPage).emailsCheck,
}: EmailConfirmationModalProps) => {
  const navigate = useNavigate()

  const preventDismiss = (e: Event) => {
    e.preventDefault()
  }

  return (
    <AlertDialog open={true}>
      <AlertDialogContent onEscapeKeyDown={preventDismiss}>
        <AlertDialogHeader>
          <AlertDialogTitle>
            <SystemCopy inline value={title} />
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div>
              <SystemCopy value={message} />
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <Button
            variant="default"
            onClick={() => void navigate(paths.root.EMAILS)}
          >
            {emailConfirmationCopy.cta}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
