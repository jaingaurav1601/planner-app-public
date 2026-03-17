# Mobile PWA Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Planner App installable as a PWA and fully usable on mobile browsers via responsive layout + bottom tab navigation.

**Architecture:** Install `@ducanh2912/next-pwa` to generate a Workbox service worker; add `app/manifest.ts` for the web manifest; hide the desktop sidebar on mobile and add a `BottomNav` component fixed to the bottom of the screen; extend `layout.tsx` metadata with PWA meta fields using the Next.js 16 `Viewport` export pattern.

**Tech Stack:** Next.js 16 App Router, `@ducanh2912/next-pwa`, Tailwind CSS, TypeScript, Lucide React icons

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `frontend/package.json` | Modify | Add `@ducanh2912/next-pwa` to dependencies |
| `frontend/next.config.ts` | Modify | Wrap with `withPWA()` |
| `frontend/src/app/manifest.ts` | Create | Web app manifest (name, icons, display, start_url) |
| `frontend/src/app/layout.tsx` | Modify | Add Viewport export + appleWebApp/icons metadata |
| `frontend/src/components/layout/Sidebar.tsx` | Modify | Add `hidden md:flex` to hide on mobile |
| `frontend/src/components/layout/BottomNav.tsx` | Create | 5-tab fixed bottom nav, mobile-only |
| `frontend/src/app/(app)/layout.tsx` | Modify | Add BottomNav, add `pb-16 md:pb-0` to main |
| `frontend/public/icons/icon-192.png` | Create | 192×192 app icon |
| `frontend/public/icons/icon-512.png` | Create | 512×512 app icon |
| `frontend/src/components/dashboard/DashboardGrid.tsx` | Modify | Verify responsive grid gaps |

---

## Task 1: Install PWA package and configure next.config.ts

**Files:**
- Modify: `frontend/package.json`
- Modify: `frontend/next.config.ts`

- [ ] **Step 1: Install the package**

```bash
cd frontend && npm install @ducanh2912/next-pwa
```

Expected: `@ducanh2912/next-pwa` appears in `package.json` dependencies (not devDependencies).

- [ ] **Step 2: Rewrite next.config.ts**

Replace the entire `frontend/next.config.ts` with:

```ts
import type { NextConfig } from 'next'
import withPWA from '@ducanh2912/next-pwa'

const nextConfig: NextConfig = {
  reactCompiler: true,
}

export default withPWA({
  dest: 'public',
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  disable: process.env.NODE_ENV === 'development',
})(nextConfig)
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: 0 errors. If `@ducanh2912/next-pwa` has no type declarations, add `// @ts-ignore` above the import.

- [ ] **Step 4: Commit**

```bash
cd frontend && git add package.json package-lock.json next.config.ts
git commit -m "feat(pwa): install @ducanh2912/next-pwa and configure service worker"
```

---

## Task 2: Create app manifest and app icons

**Files:**
- Create: `frontend/src/app/manifest.ts`
- Create: `frontend/public/icons/icon-192.png`
- Create: `frontend/public/icons/icon-512.png`

- [ ] **Step 1: Create the manifest file**

Create `frontend/src/app/manifest.ts`:

```ts
import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Planner App',
    short_name: 'Planner',
    description: 'Stay on track with tasks, goals, and habits',
    start_url: '/',
    display: 'standalone',
    background_color: '#0f1117',
    theme_color: '#6366f1',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
```

- [ ] **Step 2: Create app icons**

Create `frontend/public/icons/` directory and generate two PNG icons using a Node script.

Create and run `frontend/scripts/generate-icons.mjs`:

```js
import { createCanvas } from 'canvas'
import { writeFileSync, mkdirSync } from 'fs'

mkdirSync('public/icons', { recursive: true })

for (const size of [192, 512]) {
  const canvas = createCanvas(size, size)
  const ctx = canvas.getContext('2d')

  // Indigo background
  ctx.fillStyle = '#6366f1'
  ctx.beginPath()
  ctx.roundRect(0, 0, size, size, size * 0.2)
  ctx.fill()

  // White "P"
  ctx.fillStyle = '#ffffff'
  ctx.font = `bold ${size * 0.55}px Arial`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('P', size / 2, size / 2)

  writeFileSync(`public/icons/icon-${size}.png`, canvas.toBuffer('image/png'))
  console.log(`Created icon-${size}.png`)
}
```

Install canvas and run:
```bash
cd frontend && npm install --save-dev canvas && node scripts/generate-icons.mjs
```

Expected: `frontend/public/icons/icon-192.png` and `frontend/public/icons/icon-512.png` created.

> **Alternative if `canvas` fails to install** (native deps): Use any image editor or online tool to create two PNG files (192×192 and 512×512) with a `#6366f1` background and white "P". Place them at `frontend/public/icons/icon-192.png` and `frontend/public/icons/icon-512.png`.

- [ ] **Step 3: Verify manifest is served**

```bash
cd frontend && npm run build && npm start
```

Open `http://localhost:3000/manifest.webmanifest` — should return JSON with the manifest fields.

- [ ] **Step 4: Commit**

```bash
cd frontend && git add src/app/manifest.ts public/icons/
git commit -m "feat(pwa): add web manifest and app icons"
```

---

## Task 3: Update root layout.tsx with PWA metadata

**Files:**
- Modify: `frontend/src/app/layout.tsx`

Current file exports:
```ts
export const metadata: Metadata = {
  title: 'Planner App',
  description: 'Your daily task and goal planner',
}
```

- [ ] **Step 1: Extend the layout with PWA metadata**

Replace the metadata block and add the Viewport export. The full updated imports + exports section:

```ts
import type { Metadata, Viewport } from 'next'
```

Replace the `metadata` export:

```ts
export const metadata: Metadata = {
  title: 'Planner App',
  description: 'Your daily task and goal planner',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Planner',
  },
  icons: {
    apple: '/icons/icon-192.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#6366f1',
}
```

Do NOT add `themeColor` inside the `metadata` object — it was removed in Next.js 15+. Use the separate `viewport` export only.

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit
```

Expected: 0 errors.

- [ ] **Step 3: Commit**

```bash
cd frontend && git add src/app/layout.tsx
git commit -m "feat(pwa): add apple web app and viewport theme-color metadata"
```

---

## Task 4: Hide sidebar on mobile, create BottomNav

**Files:**
- Modify: `frontend/src/components/layout/Sidebar.tsx`
- Create: `frontend/src/components/layout/BottomNav.tsx`

### Part A — Hide Sidebar on mobile

- [ ] **Step 1: Add hidden md:flex to Sidebar aside element**

In `frontend/src/components/layout/Sidebar.tsx`, the `<aside>` currently is:

```tsx
<aside className="w-60 min-h-screen bg-[#0d1117] border-r border-[#1e2d40] text-white flex flex-col">
```

Change to:

```tsx
<aside className="hidden md:flex w-60 min-h-screen bg-[#0d1117] border-r border-[#1e2d40] text-white flex-col">
```

Note: `flex` is removed from the class string (it's redundant with `md:flex`) and replaced with `flex-col` for the column direction. `hidden md:flex` handles visibility.

### Part B — Create BottomNav component

- [ ] **Step 2: Write the failing test for BottomNav**

Create `frontend/src/components/layout/__tests__/BottomNav.test.tsx`:

```tsx
import React from 'react'
import { render, screen } from '@testing-library/react'

// Mock usePathname
jest.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
}))

// Mock next/link
jest.mock('next/link', () => {
  return function Link({ children, href }: { children: React.ReactNode; href: string }) {
    return <a href={href}>{children}</a>
  }
})

import { BottomNav } from '../BottomNav'

describe('BottomNav', () => {
  it('renders all 5 nav tabs', () => {
    render(<BottomNav />)
    expect(screen.getByLabelText('Dashboard')).toBeInTheDocument()
    expect(screen.getByLabelText('Tasks')).toBeInTheDocument()
    expect(screen.getByLabelText('Goals')).toBeInTheDocument()
    expect(screen.getByLabelText('Analytics')).toBeInTheDocument()
    expect(screen.getByLabelText('Settings')).toBeInTheDocument()
  })

  it('marks the active tab with indigo color class', () => {
    render(<BottomNav />)
    const dashboardLink = screen.getByLabelText('Dashboard').closest('a')
    expect(dashboardLink).toHaveClass('text-indigo-400')
  })

  it('inactive tabs have slate color class', () => {
    render(<BottomNav />)
    const tasksLink = screen.getByLabelText('Tasks').closest('a')
    expect(tasksLink).toHaveClass('text-slate-500')
  })
})
```

- [ ] **Step 3: Run test to verify it fails**

```bash
cd frontend && npm test -- --testPathPattern=BottomNav --watchAll=false
```

Expected: FAIL — `BottomNav` not found.

- [ ] **Step 4: Implement BottomNav**

Create `frontend/src/components/layout/BottomNav.tsx`:

```tsx
'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, CheckSquare, Target, BarChart3, Settings } from 'lucide-react'
import { cn } from '@/lib/utils'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/goals', label: 'Goals', icon: Target },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
]

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-[#0d1117] border-t border-[#1e2d40]">
      <div className="flex h-16">
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href || pathname.startsWith(href + '/')
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-1 text-xs transition-colors',
                isActive ? 'text-indigo-400' : 'text-slate-500 hover:text-slate-300'
              )}
            >
              <Icon size={20} />
              <span className="leading-none">{label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
```

- [ ] **Step 5: Run test to verify it passes**

```bash
cd frontend && npm test -- --testPathPattern=BottomNav --watchAll=false
```

Expected: PASS — 3 tests passing.

- [ ] **Step 6: Commit**

```bash
cd frontend && git add src/components/layout/Sidebar.tsx src/components/layout/BottomNav.tsx src/components/layout/__tests__/BottomNav.test.tsx
git commit -m "feat(pwa): add BottomNav for mobile, hide Sidebar below md breakpoint"
```

---

## Task 5: Wire BottomNav into app layout and add bottom padding

**Files:**
- Modify: `frontend/src/app/(app)/layout.tsx`

Current layout:
```tsx
import { Sidebar } from '@/components/layout/Sidebar'
import { TopNav } from '@/components/layout/TopNav'
import { AuthGuard } from '@/components/auth/AuthGuard'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="flex min-h-screen bg-[#0a0f1e]">
        <Sidebar />
        <div className="flex-1 flex flex-col">
          <TopNav />
          <main className="flex-1 p-6 overflow-auto bg-[#0a0f1e]">{children}</main>
        </div>
      </div>
    </AuthGuard>
  )
}
```

- [ ] **Step 1: Add BottomNav import and render, add pb-16 to main**

Replace the entire file with:

```tsx
import { Sidebar } from '@/components/layout/Sidebar'
import { TopNav } from '@/components/layout/TopNav'
import { BottomNav } from '@/components/layout/BottomNav'
import { AuthGuard } from '@/components/auth/AuthGuard'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="flex min-h-screen bg-[#0a0f1e]">
        <Sidebar />
        <div className="flex-1 flex flex-col">
          <TopNav />
          <main className="flex-1 p-6 pb-20 md:pb-6 overflow-auto bg-[#0a0f1e]">
            {children}
          </main>
        </div>
      </div>
      <BottomNav />
    </AuthGuard>
  )
}
```

Key changes:
- `pb-20 md:pb-6` on `<main>` — adds 80px bottom padding on mobile so content isn't hidden behind the 64px BottomNav, reverts to 24px on desktop
- `<BottomNav />` added after the main flex container (outside, so it overlays with `fixed` positioning)

- [ ] **Step 2: Verify build**

```bash
cd frontend && npm run build
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
cd frontend && git add src/app/(app)/layout.tsx
git commit -m "feat(pwa): wire BottomNav into app layout with mobile bottom padding"
```

---

## Task 6: Responsive layout fixes

**Files:**
- Modify: `frontend/src/components/dashboard/DashboardGrid.tsx`

- [ ] **Step 1: Check and fix progress row responsive classes**

In `frontend/src/components/dashboard/DashboardGrid.tsx`, the progress row (Streak + Goals) should use `grid-cols-1 md:grid-cols-3`. Verify line ~50. If it already has that, no change needed.

Also verify the outer container uses `space-y-4 md:space-y-6` or at least `space-y-4` so sections aren't too cramped on mobile. If the outer `<div>` uses `space-y-6`, change to `space-y-4 md:space-y-6`.

- [ ] **Step 2: Check TopNav for mobile usability**

Open `frontend/src/components/layout/TopNav.tsx`. Verify that on small screens it doesn't overflow. If the user name is too long and overflows, add `truncate` or `hidden sm:block` to the name span. Do the minimum needed — don't restructure if it already works.

- [ ] **Step 3: Verify build passes**

```bash
cd frontend && npm run build
```

Expected: Build completes with no errors and no TypeScript errors.

- [ ] **Step 4: Commit**

```bash
cd frontend && git add src/components/dashboard/DashboardGrid.tsx src/components/layout/TopNav.tsx
git commit -m "feat(pwa): responsive layout fixes for mobile screens"
```

---

## Task 7: End-to-end build verification and deploy

**Files:** None new — verification only.

- [ ] **Step 1: Full build**

```bash
cd frontend && npm run build
```

Expected output:
- `✓ Compiled successfully`
- No TypeScript errors
- Route list includes all pages as before
- No warnings about missing service worker files

- [ ] **Step 2: Run all frontend tests**

```bash
cd frontend && npm test -- --watchAll=false
```

Expected: All tests pass including the new BottomNav tests.

- [ ] **Step 3: Deploy to Vercel production**

```bash
cd frontend && npx vercel --prod --yes
```

Note the deployment URL from output (format: `frontend-xxxxx-gaurav-jains-projects-906c220a.vercel.app`).

- [ ] **Step 4: Update getplanner.vercel.app alias**

```bash
npx vercel alias set <new-deployment-url> getplanner.vercel.app
```

- [ ] **Step 5: Smoke test on mobile**

Open `https://getplanner.vercel.app` on a real mobile device or Chrome DevTools mobile emulation (375px width).

Verify:
- Sidebar is NOT visible
- Bottom tab bar IS visible with 5 tabs
- Active tab highlighted in indigo
- Dashboard content scrolls without being hidden by tab bar
- All 5 tabs navigate correctly

- [ ] **Step 6: PWA install check**

In Chrome DevTools → Application → Manifest tab:
- Name: "Planner App"
- Icons: both 192 and 512 show previews
- Start URL: `/`
- Display: standalone

In Chrome DevTools → Application → Service Workers:
- Service worker is registered and active (production only)

- [ ] **Step 7: Final commit if any smoke test fixes were needed**

```bash
cd frontend && git add -A && git commit -m "fix(pwa): smoke test fixes"
git push origin main
```
