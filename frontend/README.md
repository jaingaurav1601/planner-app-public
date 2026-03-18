# Planner App — Frontend

Next.js 16 App Router frontend, deployed on Vercel.

**Production URL:** `https://getplanner.vercel.app`

---

## Prerequisites

- Node.js 18+

---

## Environment Variables

| Variable | Description |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend API base URL (e.g. `https://plannerxapp-api.vercel.app`) |

Copy `.env.local.example` to `.env.local` and set `NEXT_PUBLIC_API_URL`.

> Note: `NEXT_PUBLIC_*` variables are baked into the build. Changing them requires a redeploy.

---

## Local Development

```bash
npm install
npm run dev    # starts on http://localhost:3000
```

---

## Testing

Tests use Jest + React Testing Library.

```bash
npm test                              # run all tests once
npm test -- --watchAll               # watch mode
npm test -- --testPathPattern=BottomNav  # run a specific component test
```

---

## Folder Structure

```
src/
  app/              # Next.js App Router — pages and layouts
    (app)/          # Authenticated app layout (Sidebar + TopNav + BottomNav)
    manifest.ts     # PWA web manifest
  components/       # Reusable UI components, grouped by feature
    layout/         # Sidebar, TopNav, BottomNav
    dashboard/      # DashboardGrid, stat cards
    tasks/          # TaskList, TaskForm, TaskCard
    goals/          # GoalsPage, GoalCard
    habits/         # HabitCard, HabitList
    auth/           # AuthGuard, LoginForm
  hooks/            # Custom React hooks (useAuth, useTaskFilters, etc.)
  store/            # Zustand stores (authStore)
  lib/              # Shared utilities
    api.ts          # Axios instance with auth interceptors + token refresh
    utils.ts        # cn() Tailwind class merger
  types/            # TypeScript type definitions
```

---

## Key Patterns

**Auth:** Managed by Zustand (`store/authStore.ts`) with `persist` middleware. Access and refresh tokens stored in localStorage. The API client (`lib/api.ts`) automatically refreshes the access token on 401 responses.

**Data fetching:** TanStack Query (`@tanstack/react-query`) for all server state. Query keys follow the pattern `['resource', filters]`. Mutations use `useMutation` with `queryClient.invalidateQueries` on success.

**Styling:** Tailwind CSS with a dark theme (`#0a0f1e` background, `#6366f1` indigo accent). The `cn()` utility merges class names. Responsive breakpoint: `md:` = 768px (sidebar visible, bottom nav hidden).

**PWA:** Configured via `@ducanh2912/next-pwa`. Service worker is disabled in development. App manifest at `/manifest.webmanifest`.
