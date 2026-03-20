import { Page } from '@playwright/test'

export const ALICE = {
  name: 'Alice Demo',
  email: 'alice.demo.caregiver@mailinator.com',
  password: 'Demo1234!',
}

export const BOB = {
  name: 'Bob Demo',
  email: 'bob.demo.dependent@mailinator.com',
  password: 'Demo1234!',
}

export const CAROL = {
  name: 'Carol Demo',
  email: 'carol.demo.caregiver2@mailinator.com',
  password: 'Demo1234!',
}

/** Register a new user. Throws if registration fails. */
export async function registerUser(
  page: Page,
  user: { name: string; email: string; password: string }
) {
  await page.goto('/register')
  await page.waitForLoadState('networkidle')
  await page.getByLabel('Name').fill(user.name)
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password', { exact: true }).fill(user.password)
  await page.getByLabel('Confirm Password').fill(user.password)
  await page.getByRole('button', { name: /create account/i }).click()
  await page.waitForURL(/\/dashboard|\/caregivers/, { timeout: 15000 })
}

/** Login an existing user. */
export async function loginUser(
  page: Page,
  user: { email: string; password: string }
) {
  await page.goto('/login')
  await page.waitForLoadState('networkidle')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: /sign in/i }).click()
  await page.waitForURL('**/dashboard', { timeout: 15000 })
}

/** Try login first; if it fails (e.g., account doesn't exist), register. */
export async function setupAccount(
  page: Page,
  user: { name: string; email: string; password: string }
) {
  await page.goto('/login')
  await page.waitForLoadState('networkidle')
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel('Password').fill(user.password)
  await page.getByRole('button', { name: /sign in/i }).click()

  try {
    await page.waitForURL('**/dashboard', { timeout: 8000 })
  } catch {
    // Login failed — register instead
    await registerUser(page, user)
  }
}

export async function sendInvite(page: Page, email: string) {
  await page.goto('/caregivers')
  await page.waitForLoadState('networkidle')
  const emailInput = page.getByPlaceholder(/email/i).first()
  await emailInput.fill(email)
  const sendBtn = page.getByRole('button', { name: /send invite/i })
  await sendBtn.click()
  // Wait for either success or error toast
  await page.waitForTimeout(3000)
}
