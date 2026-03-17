# Mobile PWA Design Spec

## Goal

Make the Planner App fully usable on mobile browsers and installable as a Progressive Web App (PWA) with offline support.

## Approach

Use `@ducanh2912/next-pwa` (regular `dependency`, not devDependency) for service worker/Workbox precaching, Next.js App Router's native `manifest.ts` for the web manifest, and Tailwind CSS responsive utilities for layout changes. No new pages — all changes are to existing layout and components.

## Tech Stack

- `@ducanh2912/next-pwa` (Workbox-based service worker, regular dependency)
- Next.js 16 App Router `manifest.ts` with `MetadataRoute.Manifest` type
- Tailwind CSS breakpoints (`md:` = 768px+)
- SVG/PNG app icons (192×192, 512×512)

---

## 1. PWA Shell

### `frontend/src/app/manifest.ts`
Next.js 16 generates `manifest.webmanifest` from this file. Use `MetadataRoute.Manifest` return type:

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
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
```

Note: `start_url: '/'` (not `/dashboard`) — avoids the auth guard redirect flash on cold/offline launch. The root `'/'` redirects to `/dashboard` for authenticated users, or to `/login` otherwise.

### `frontend/next.config.ts` — complete file
Wrap existing config with `withPWA`. Note: `reactCompiler: true` and `@ducanh2912/next-pwa` are compatible — both modify webpack config independently and do not conflict. Verify the build after wrapping.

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

### App Icons
- `/public/icons/icon-192.png` — 192×192 PNG, indigo `#6366f1` background, white "P"
- `/public/icons/icon-512.png` — 512×512 PNG, same design
- Generated as static PNG files (can use a Node script or manual creation)

### `frontend/src/app/layout.tsx` — PWA meta additions
Extend the existing `metadata` export for theme color and icons (idiomatic Next.js App Router approach). Add only `apple-mobile-web-app-capable` as a raw `<meta>` tag since it is not supported by the `Metadata` API:

```ts
import type { Metadata, Viewport } from 'next'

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

// `themeColor` moved to Viewport export — required in Next.js 15/16
// (top-level `themeColor` on Metadata was removed in Next.js 15)
export const viewport: Viewport = {
  themeColor: '#6366f1',
}
```

No raw `<meta>` tags needed in JSX. The `theme_color` in `manifest.ts` covers the installed PWA case; the `viewport` export covers the browser tab case.

---

## 2. Bottom Tab Navigation (Mobile)

New component: `frontend/src/components/layout/BottomNav.tsx`

Five tabs matching the existing sidebar links:
- Dashboard (`/dashboard`) — grid icon
- Tasks (`/tasks`) — checkbox icon
- Goals (`/goals`) — target icon
- Analytics (`/analytics`) — chart icon
- Settings (`/settings`) — gear icon

Behavior:
- Fixed to bottom, `z-50`, full width
- Active tab highlighted with indigo accent (`text-indigo-400`)
- Inactive tabs: `text-slate-500`
- Only visible below `md`: `fixed bottom-0 left-0 right-0 md:hidden`
- Background: `bg-[#0d1117] border-t border-[#1e2d40]`
- Height: `h-16` with icons + labels

### Integration in `frontend/src/app/(app)/layout.tsx`
- Import and render `<BottomNav />` after the `<main>` element
- Add `pb-16 md:pb-0` to the `<main>` scroll container so page content is not hidden behind the tab bar

---

## 3. Sidebar — Explicit Mobile Hide

`frontend/src/components/layout/Sidebar.tsx` currently has no responsive visibility classes. **This must be changed explicitly:**

Current:
```tsx
<aside className="w-60 min-h-screen bg-[#0d1117] border-r border-[#1e2d40] ...">
```

Required change — add `hidden md:flex` (or `hidden md:block` depending on the aside's flex context):
```tsx
<aside className="hidden md:flex w-60 min-h-screen bg-[#0d1117] border-r border-[#1e2d40] ...">
```

Without this the sidebar and bottom nav will both show on mobile, breaking the layout.

---

## 4. Responsive Layout Fixes

### `DashboardGrid.tsx`
- Stats row: `grid-cols-2 lg:grid-cols-4` — already correct
- Progress row (Streak + Goals): change `grid-cols-1 md:grid-cols-3` — verify it has this, add if missing
- Add `gap-3 md:gap-4` for tighter mobile spacing

### Tasks page
- Filter bar: ensure `flex-wrap` so search + filters stack on narrow screens
- Search input: `w-full sm:w-auto`

### Analytics page
- Charts grid: `grid-cols-1 lg:grid-cols-2` — already correct
- Date pickers: already has `flex-wrap`

### Settings page
- Check for fixed-width containers — replace with `w-full max-w-lg mx-auto`

### `app/(app)/layout.tsx` — top header
- Ensure the top header (notification bell + user name) is visible and not obscured on mobile
- Verify `<main>` has `overflow-y-auto` and `flex-1` so it scrolls independently

---

## 5. Offline Behavior

Workbox precaches all static assets and the app shell on install.

For API calls (dynamic data):
- TanStack Query's `staleTime` and `gcTime` serve cached data automatically when offline
- No explicit offline indicator needed for MVP — stale data is acceptable
- `reloadOnOnline: true` in PWA config refreshes when connectivity restores

Service worker lifecycle:
- New SW waits for all tabs to close before activating (default Workbox)
- SW disabled in development (`disable: process.env.NODE_ENV === 'development'`) to avoid caching issues during dev

---

## 6. File Changes

| Action | File |
|--------|------|
| Create | `frontend/src/app/manifest.ts` |
| Create | `frontend/src/components/layout/BottomNav.tsx` |
| Create | `frontend/public/icons/icon-192.png` |
| Create | `frontend/public/icons/icon-512.png` |
| Modify | `frontend/next.config.ts` — add withPWA wrapper (full file shown above) |
| Modify | `frontend/src/app/layout.tsx` — extend metadata with themeColor, appleWebApp, icons |
| Modify | `frontend/src/app/(app)/layout.tsx` — add BottomNav, add pb-16 md:pb-0 to main |
| Modify | `frontend/src/components/layout/Sidebar.tsx` — add `hidden md:flex` to aside |
| Modify | `frontend/src/components/dashboard/DashboardGrid.tsx` — verify/add responsive gaps |
| Modify | `frontend/package.json` — add @ducanh2912/next-pwa to `dependencies` (not devDependencies) |

---

## 7. Testing Checklist

- `npm run build` locally — verify no SW or TypeScript errors
- Open on mobile browser — sidebar hidden, bottom nav visible, no content clipped
- Chrome DevTools → Application → Manifest — all fields present, icons load
- Chrome DevTools → Application → Service Workers — registered and active
- "Add to Home Screen" prompt on Android Chrome
- Install and launch — opens to `/` then redirects correctly
- Throttle to offline — cached shell loads, stale data shows, no crash
