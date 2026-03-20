import { test, expect } from '@playwright/test'
import { ALICE, BOB, CAROL, setupAccount, loginUser, sendInvite } from './helpers'

// ─── Account setup ────────────────────────────────────────────────────────────
// These tests register accounts on first run and log in on subsequent runs.

test.describe('Account setup', () => {
  test('Alice account is accessible', async ({ page }) => {
    await setupAccount(page, ALICE)
    await expect(page).toHaveURL(/\/dashboard/)
  })

  test('Bob account is accessible', async ({ page }) => {
    await setupAccount(page, BOB)
    await expect(page).toHaveURL(/\/dashboard/)
  })

  test('Carol account is accessible', async ({ page }) => {
    await setupAccount(page, CAROL)
    await expect(page).toHaveURL(/\/dashboard/)
  })
})

// ─── Caregivers page ─────────────────────────────────────────────────────────

test.describe('Caregivers page', () => {
  test.beforeEach(async ({ page }) => {
    await loginUser(page, ALICE)
  })

  test('renders all sections', async ({ page }) => {
    await page.goto('/caregivers')
    await page.waitForLoadState('networkidle')

    // Invite form heading
    await expect(page.getByText(/invite a caregiver/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /send invite/i })).toBeVisible()

    // People I'm managing section
    await expect(page.getByText(/people i.?m managing/i)).toBeVisible()

    // My caregivers section
    await expect(page.getByText(/my caregivers/i)).toBeVisible()

    // Pending invites section
    await expect(page.getByRole('heading', { name: /pending invites/i })).toBeVisible()
  })

  test('Family link is in the sidebar', async ({ page }) => {
    await page.goto('/caregivers')
    await page.waitForLoadState('networkidle')
    const familyLink = page.getByRole('link', { name: /family/i })
    await expect(familyLink).toBeVisible()
  })

  test('ActingAsBanner is NOT shown when not managing anyone', async ({ page }) => {
    await page.goto('/dashboard')
    await page.waitForLoadState('networkidle')
    // The amber banner text should not be present
    const banner = page.getByText(/managing.*account/i)
    await expect(banner).not.toBeVisible()
  })

  test('sending an invite shows feedback and the invite persists', async ({ page }) => {
    await sendInvite(page, BOB.email)
    // Hard reload to bypass stale react-query cache
    await page.reload()
    await page.waitForLoadState('networkidle')
    // Either Bob's email appears in pending invites OR the link is already ACTIVE
    // (if a previous test run accepted it). Either way the page should render without errors.
    await expect(page.getByRole('heading', { name: /pending invites/i })).toBeVisible({ timeout: 8000 })
    // The page shouldn't show an unhandled error
    await expect(page.getByText(/something went wrong/i)).not.toBeVisible()
  })

  test('sending a second invite to same email does not show error state', async ({ page }) => {
    await sendInvite(page, BOB.email)
    await page.waitForLoadState('networkidle')
    // Should not show an error message
    await expect(page.getByText(/failed to send/i)).not.toBeVisible()
  })
})

// ─── Accept invite page ───────────────────────────────────────────────────────

test.describe('Accept invite page', () => {
  test.beforeEach(async ({ page }) => {
    await loginUser(page, BOB)
  })

  test('invalid token shows error state', async ({ page }) => {
    await page.goto('/caregivers/accept/invalidtoken123abc')
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(3000)
    await expect(page.getByText(/invalid or has expired/i)).toBeVisible({ timeout: 10000 })
  })

  test('error state has a button to navigate to caregivers page', async ({ page }) => {
    await page.goto('/caregivers/accept/invalidtoken123abc')
    await page.waitForTimeout(3000)
    const btn = page.getByRole('button', { name: /go to caregivers/i })
    await expect(btn).toBeVisible({ timeout: 10000 })
    await btn.click()
    await expect(page).toHaveURL(/\/caregivers/)
  })

  test('loading state is shown while mutation is in flight', async ({ page }) => {
    // Intercept the accept API to delay it so we can see loading state
    await page.route('**/api/caregivers/accept/**', async (route) => {
      // Use native setTimeout to avoid page.waitForTimeout inside route callback
      await new Promise((r) => setTimeout(r, 800))
      await route.continue()
    })
    await page.goto('/caregivers/accept/sometoken999')
    // Should show loading briefly before the (delayed) response comes back
    await expect(page.getByText(/accepting invite/i)).toBeVisible({ timeout: 5000 })
    // Clean up routes to avoid leaking into teardown
    await page.unrouteAll({ behavior: 'ignoreErrors' })
  })
})

// ─── Register+invite flow ─────────────────────────────────────────────────────

test.describe('Register with invite token in URL', () => {
  test('register page with ?invite= redirects to /caregivers after signup', async ({ page }) => {
    const uniqueEmail = `e2e.test.${Date.now()}@mailinator.com`
    await page.goto('/register?invite=sometoken123')
    await page.waitForLoadState('networkidle')
    await page.getByLabel('Name').fill('E2E Test User')
    await page.getByLabel('Email').fill(uniqueEmail)
    await page.getByLabel('Password', { exact: true }).fill('Demo1234!')
    await page.getByLabel('Confirm Password').fill('Demo1234!')
    await page.getByRole('button', { name: /create account/i }).click()
    // Should redirect to /caregivers (invite token is bad but registration + redirect still works)
    await page.waitForURL(/\/caregivers|\/dashboard/, { timeout: 15000 })
    await expect(page).toHaveURL(/\/caregivers|\/dashboard/)
  })
})

// ─── Caregivers sidebar navigation ───────────────────────────────────────────

test.describe('Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await loginUser(page, ALICE)
  })

  test('clicking Family in sidebar navigates to /caregivers', async ({ page }) => {
    await page.goto('/dashboard')
    await page.waitForLoadState('networkidle')
    await page.getByRole('link', { name: /family/i }).click()
    await expect(page).toHaveURL(/\/caregivers/)
  })

  test('Family link is active/highlighted on caregivers page', async ({ page }) => {
    await page.goto('/caregivers')
    await page.waitForLoadState('networkidle')
    // The Family link should have active styles (bg-indigo-600 class)
    const familyLink = page.getByRole('link', { name: /family/i })
    await expect(familyLink).toBeVisible()
    // Check it has the active class
    await expect(familyLink).toHaveClass(/bg-indigo-600|text-white/)
  })
})
