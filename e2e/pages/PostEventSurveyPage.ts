import { expect, type Locator } from '@playwright/test'
import { BasePage } from './BasePage'

/** The post-event survey, answered one question at a time. */
export class PostEventSurveyPage extends BasePage {
  async navigate(eventId: string): Promise<void> {
    await this.page.goto(`/pesquisa/${eventId}`)
    await this.waitForPageLoad()
    await this.waitForHydration()
  }

  async reload(): Promise<void> {
    await this.page.reload()
    await this.waitForPageLoad()
    await this.waitForHydration()
  }

  question(text: string): Locator {
    return this.page.locator('form').getByRole('heading', { level: 2, name: text })
  }

  async expectPosition(index: number): Promise<void> {
    await expect(this.page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index))
  }

  async continue(label = 'Continuar'): Promise<void> {
    await this.page.getByRole('button', { name: label }).click()
  }
}
