import type { Page } from '@playwright/test'

export async function chooseObjectiveOption(page: Page, label: string, option: string) {
  await page.locator('.objective-picker summary').filter({ has: page.getByText(label, { exact: true }) }).click()
  await page.locator('.objective-picker[open]').getByRole('button', { name: option, exact: true }).first().click()
}
