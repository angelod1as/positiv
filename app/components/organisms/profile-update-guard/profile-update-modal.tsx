import { useNavigate } from "react-router"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog"
import { Button } from "~/components/atoms/button/button"
import { fallbackSystemCopy, type SystemText } from "~/business/cms/system-copy"
import { sharedSystemCopyPage } from "~/business/cms/system-copy-pages"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { cpfExemptionCopy, profileUpdateCopy } from "~/copy/account"
import { PROFILE_REQUIREMENTS } from "./profile-update-config"

type ProfileUpdateModalProps = {
  cpfExemptionLink?: string | null
  title?: SystemText
  message?: SystemText
}

export const ProfileUpdateModal = ({
  cpfExemptionLink = null,
  title = fallbackSystemCopy(sharedSystemCopyPage).profileUpdateTitle,
  message = fallbackSystemCopy(sharedSystemCopyPage).profileUpdate,
}: ProfileUpdateModalProps) => {
  const navigate = useNavigate()

  const handleUpdateProfile = () => {
    navigate(PROFILE_REQUIREMENTS.targetPath)
  }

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
            <div data-testid="profile-update-description">
              <div className="space-y-2">
                <SystemCopy value={message} />
                {cpfExemptionLink && (
                  <a
                    href={cpfExemptionLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    {cpfExemptionCopy.requestLink}
                  </a>
                )}
              </div>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <Button variant="default" onClick={handleUpdateProfile}>
            {profileUpdateCopy.cta}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}