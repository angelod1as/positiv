import { Separator } from "@radix-ui/react-separator"
import { Form } from "react-router"
import { clearLikertDrafts } from "~/components/forms/custom/likert/likert-order"
import {
  getContext,
  getUserContext,
  logoutUser,
} from "~/business/auth/auth.server"
import { systemCopyText } from "~/business/cms/system-copy"
import { accountSystemCopyPage } from "~/business/cms/system-copy-pages"
import { loadSystemCopy } from "~/business/cms/system-copy.server"
import { showsLikertEntryPoints } from "~/business/profile/likert-answers.server"
import { Button } from "~/components/atoms/button/button"
import { SystemCopy } from "~/components/atoms/system-copy/system-copy"
import { useSystemCopy } from "~/components/atoms/system-copy/use-system-copy"
import ConfirmDialog from "~/components/molecules/confirm-dialog/confirm-dialog"
import { accountCopy } from "~/copy/account"
import { metaCopy } from "~/copy/meta"
import paths from "~/lib/paths"
import { createMetaArray } from "~/lib/helpers/meta"
import type { Route } from "./+types/account-page"

const {
  root: { CODE_OF_CONDUCT, EMAILS },
  dash: {
    account: { CHANGE_PASSWORD, BASIC_DATA },
    participant: { AGREE_TO_TERMS, MY_PARTIES },
  },
} = paths

export function meta({}: Route.MetaArgs) {
  return createMetaArray(metaCopy.account.title)
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const { currentProfile } = await getUserContext(request, params)
  const [likert, systemCopy] = await Promise.all([
    showsLikertEntryPoints(),
    loadSystemCopy(accountSystemCopyPage, request),
  ])
  return {
    basic_data_filled: currentProfile?.basic_data_filled,
    likert,
    systemCopy,
  }
}

export async function action({ params, request }: Route.ActionArgs) {
  const context = await getContext(request, params)
  return await logoutUser(context)
}

/* TODO: Implement account deletion
It needs, in this order:
- remove sensitive data from the profile
- remove the Auth user
*/

const AccountPage = ({ loaderData }: Route.ComponentProps) => {
  const { basic_data_filled, likert } = loaderData
  const { copy: text, live } = useSystemCopy(
    accountSystemCopyPage,
    loaderData.systemCopy,
  )

  return (
    <>
      {live}
      <h1>
        <SystemCopy inline value={text.accountTitle} />
      </h1>

      <div className="flex flex-col gap-12 h-full">
        <div className="flex flex-col gap-4">
          <Button variant="outline" to={CHANGE_PASSWORD}>
            {accountCopy.changePassword}
          </Button>
          {basic_data_filled ? (
            <>
              <Button variant="outline" to={BASIC_DATA}>
                {accountCopy.editBasicData}
              </Button>
              <Button variant="outline" to={AGREE_TO_TERMS}>
                {accountCopy.terms}
              </Button>
            </>
          ) : (
            <Button variant="outline" to={AGREE_TO_TERMS}>
              {accountCopy.fillBasicData}
            </Button>
          )}
          <Button variant="outline" to={EMAILS}>
            {accountCopy.emails}
          </Button>
          {likert && (
            <Button variant="outline" to={MY_PARTIES}>
              {accountCopy.likert}
            </Button>
          )}
          <Button variant="outline" to={CODE_OF_CONDUCT}>
            {accountCopy.codeOfConduct}
          </Button>
        </div>
        <div className="flex flex-col gap-4">
          <Separator />
          <Form method="POST" className="w-full" onSubmit={clearLikertDrafts}>
            <Button variant="outline" className="w-full">
              {accountCopy.logout}
            </Button>
          </Form>

          <ConfirmDialog
            title={systemCopyText(text.deleteAccountTitle)}
            description={
              <SystemCopy value={text.deleteAccountBody} />
            }
            cancelLabel={accountCopy.deleteAccount.cancelLabel}
          >
            <ConfirmDialog.Trigger variant="destructive">
              {accountCopy.deleteAccount.trigger}
            </ConfirmDialog.Trigger>
          </ConfirmDialog>
        </div>
      </div>
    </>
  )
}

export default AccountPage
