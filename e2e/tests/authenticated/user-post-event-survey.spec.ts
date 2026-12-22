import { expect, test } from '@playwright/test'
import { surveySystemCopy } from '../../../app/copy/system/survey'
import { ageConfirmedState } from '../../fixtures/age-gate'
import { performUILogin } from '../../fixtures/auth'
import { PostEventSurveyPage } from '../../pages/PostEventSurveyPage'
import { getProfileId } from '../../utils/likert-helpers'
import { createEndedEventAttendedBy, setSurveyEnabled } from '../../utils/survey-helpers'
import {
  createTestUser,
  generateTestEmail,
  generateTestPassword,
} from '../../utils/user-management'

test.describe('WEB-133: the post-event survey page', () => {
  // A survey is answered once per person and party: the shared participant
  // would carry the answer into the next run.
  test.use({ storageState: ageConfirmedState() })

  test('someone who attended answers the survey, picking up where they left off', async ({
    page,
  }) => {
    test.setTimeout(120_000)

    const email = generateTestEmail()
    const password = generateTestPassword()
    const user = await createTestUser(email, password)
    await performUILogin(page, email, password)
    const event = await createEndedEventAttendedBy(await getProfileId(user.id))
    const survey = new PostEventSurveyPage(page)

    try {
      await setSurveyEnabled(true)

      // WEB-134: the dashboard points the person to the survey.
      const openSurveys = page.getByRole('list', { name: 'Pesquisas abertas' })
      const openSurvey = openSurveys.getByRole('listitem').filter({ hasText: event.title })
      await survey.navigateTo('/dashboard')
      await openSurvey.getByRole('link', { name: 'Responder pesquisa' }).click()
      await expect(page).toHaveURL(new RegExp(`/pesquisa/${event.id}$`))
      await survey.waitForPageLoad()
      await survey.waitForHydration()
      await expect(page.getByRole('heading', { level: 1, name: event.title })).toBeVisible()
      await expect(page.getByText(surveySystemCopy.groupNotice)).toBeVisible()

      // WEB-161: the opening comes first, the text blocks sit between the
      // questions and a question may carry supporting text.
      await expect(survey.question('Feedback da festa')).toBeVisible()
      await expect(page.getByText('Pode soltar o verbo.')).toBeVisible()
      await survey.continue('Começar')

      await expect(survey.question('Como foi a festa, de modo geral?')).toBeVisible()
      await expect(page.getByText('Pense na festa toda.')).toBeVisible()
      await survey.expectPosition(2)
      await page.getByRole('radio', { name: /^5/ }).check()
      await survey.continue()

      await expect(survey.question('Sobre o local')).toBeVisible()
      await survey.continue()
      await expect(survey.question('Você voltaria numa próxima festa?')).toBeVisible()

      // Closing the page and coming back by the same link keeps the answers.
      await survey.reload()
      await expect(survey.question('Você voltaria numa próxima festa?')).toBeVisible()
      await survey.expectPosition(4)

      await page.getByRole('radio', { name: 'Sim' }).check()
      await survey.continue()

      await expect(survey.question('Quer deixar um recado para a equipe?')).toBeVisible()
      await page.locator('form').getByRole('textbox').fill('Foi linda.')
      await survey.continue('Enviar respostas')

      await expect(page.getByText(surveySystemCopy.sent)).toBeVisible()

      await survey.reload()
      await expect(page.getByText(surveySystemCopy.answered)).toBeVisible()

      // Answered, the survey leaves the dashboard.
      await survey.navigateTo('/dashboard')
      await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible()
      await expect(openSurvey).toHaveCount(0)
    } finally {
      await setSurveyEnabled(false)
    }
  })
})
