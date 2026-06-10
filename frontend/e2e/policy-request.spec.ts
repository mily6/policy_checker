import { expect, test } from '@playwright/test'

test('SaaS personal-data request requires DPA, then resubmits after evidence upload', async ({
  page,
}) => {
  await page.goto('/')

  await expect(page.getByRole('heading', { name: 'Policy Checker' })).toBeVisible()
  await page.locator('#login-username').fill('admin')
  await page.locator('#login-password').fill('PolicyChecker123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByText('ADMIN').first()).toBeVisible()

  await page.locator('#request-title').fill('E2E Acme Analytics renewal')
  await page.locator('#request-type').selectOption('NEW_SOFTWARE')
  await page
    .locator('#request-description')
    .fill('Annual analytics platform subscription for campaign reporting.')
  await page.locator('#request-category').selectOption('SAAS')
  await page.locator('#annual-cost').fill('8000')
  await page.locator('#currency').selectOption('EUR')
  await page.locator('#department').fill('Marketing')

  const businessOwner = page.locator('#business-owner')
  await expect(businessOwner).toBeEnabled()
  await businessOwner.selectOption({ index: 1 })

  await page.locator('#vendor-name').fill('Acme Analytics')
  await page.locator('#vendor-country').fill('US')
  await page.locator('#processes-personal-data').check()
  await page.locator('#data-categories').fill('Customer emails, usage logs')
  await page.locator('#data-classification').selectOption('PERSONAL_DATA')
  await page.locator('#has-dpa').selectOption('NO')
  await page.locator('#outside-eea').selectOption('YES')
  await page.locator('#justification').fill('Needed for campaign reporting and renewal continuity.')

  await page.getByRole('button', { name: 'Submit for evaluation' }).click()

  await expect(
    page.getByRole('status').filter({ hasText: 'Status: NEEDS_INFORMATION' }),
  ).toContainText('decision: MISSING_INFORMATION')
  await expect(page.getByText('Decision: MISSING_INFORMATION').first()).toBeVisible()
  await expect(
    page.getByLabel('Matched rules').getByText('Missing: dpa_document'),
  ).toBeVisible()

  await page.getByLabel('Document type').selectOption('DPA')
  await page.getByLabel('File').setInputFiles('e2e/fixtures/signed-dpa-e2e.txt')
  await page.locator('#attachment-description').fill('Signed DPA from vendor.')
  await page.getByRole('button', { name: 'Upload document' }).click()

  await expect(page.getByText('Document uploaded and audited.')).toBeVisible()
  await expect(page.getByText('signed-dpa-e2e.txt', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Resubmit evidence' }).click()

  await expect(page.getByText('Evidence resubmitted and evaluated.')).toBeVisible()
  await expect(page.getByText('Status: IN_REVIEW').first()).toBeVisible()
  await expect(page.getByText('Decision: REQUIRES_REVIEW').first()).toBeVisible()
  await expect(
    page.getByLabel('Matched rules').getByText('Missing: dpa_document'),
  ).toHaveCount(0)
})
