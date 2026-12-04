import {
  fallbackSystemCopy,
  type SystemCopy as Texts,
} from "~/business/cms/system-copy"
import { sharedSystemCopyPage } from "~/business/cms/system-copy-pages"
import type { ProfileWithRoles } from "~types/database/entities.types"
import { EmailConfirmationModal } from "./email-confirmation-modal"
import { isExemptPath } from "./profile-update-config"
import { ProfileUpdateModal } from "./profile-update-modal"

type ProfileUpdateGuardProps = {
  currentProfile: ProfileWithRoles | null
  currentPath: string
  needsProfileUpdate: boolean
  needsEmailConfirmation: boolean
  cpfExemptionLink?: string | null
  /** The notices' published texts; the code copy where none were read. */
  text?: Texts<keyof typeof sharedSystemCopyPage.fields> | null
}

export const ProfileUpdateGuard = ({
  currentProfile,
  currentPath,
  needsProfileUpdate,
  needsEmailConfirmation,
  cpfExemptionLink = null,
  text,
}: ProfileUpdateGuardProps) => {
  const copy = text ?? fallbackSystemCopy(sharedSystemCopyPage)

  if (!currentProfile) {
    return null
  }

  if (isExemptPath(currentPath)) {
    return null
  }

  if (needsProfileUpdate) {
    return (
      <ProfileUpdateModal
        cpfExemptionLink={cpfExemptionLink}
        title={copy.profileUpdateTitle}
        message={copy.profileUpdate}
      />
    )
  }

  if (needsEmailConfirmation) {
    return (
      <EmailConfirmationModal
        title={copy.emailsCheckTitle}
        message={copy.emailsCheck}
      />
    )
  }

  return null
}