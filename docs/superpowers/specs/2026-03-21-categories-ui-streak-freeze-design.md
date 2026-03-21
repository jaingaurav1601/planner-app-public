# Categories UI + Streak Freeze Button — Design Spec

**Date:** 2026-03-21
**Status:** Approved

---

## Overview

Two small, self-contained frontend features that complete functionality already fully implemented in the backend.

1. **Categories UI** — expose the existing `/api/categories` backend on the Tasks page: filter bar, category chip picker in task form, and a manage modal.
2. **Streak Freeze button** — add a "Use Freeze" button to the StreakWidget that calls the existing `POST /api/streaks/freeze` endpoint with a confirmation dialog.

Neither feature requires backend changes.

### Prerequisites

Before implementing Feature 2, install the shadcn AlertDialog component (not currently in the project):
```bash
cd frontend && npx shadcn@latest add alert-dialog
```

---

## Feature 1: Categories UI

### Placement

Categories are managed **inline on the Tasks page** — no dedicated `/categories` route. A filter bar sits above the task list, and a "Manage" button opens a modal for CRUD operations.

### Components

#### 1. Category Filter Bar (`frontend/src/components/tasks/CategoryFilterBar.tsx`)

- Rendered at the top of the Tasks page, above the existing TaskFilters bar
- Shows one chip per category (colored pill with the category's hex color)
- First chip: "All" (selected by default, shows all tasks)
- Clicking a category chip filters the task list to that category only
- "Manage ⚙️" button on the right opens the Manage Categories modal
- Only rendered when there is at least one category (or the manage button is always visible)

#### 2. Manage Categories Modal (`frontend/src/components/tasks/ManageCategoriesModal.tsx`)

- Triggered by the "Manage" button in the filter bar
- **Create:** text input for name + color swatch picker (predefined palette of 8 colors) + "Add" button
- **Delete:** each existing category row has a red ✕ button; deletion is immediate with a confirmation toast
- Color palette: `["#6366f1","#10b981","#f59e0b","#ef4444","#3b82f6","#8b5cf6","#ec4899","#64748b"]`
- Duplicate name validation (backend returns 409 — display inline error)
- No rename/recolor for now (YAGNI — the backend exposes `PATCH /api/categories/:id` but it is intentionally not wired up in this release)

#### 3. Task Form Category Picker (modify `frontend/src/components/tasks/TaskForm.tsx`)

- New field: **Category** — displayed as a row of color chip pills
- Each chip shows the category color as background + name
- One click selects; clicking the selected chip deselects (sets to none)
- A "none" chip is always shown to clear the selection
- When there are no categories, show "No categories yet — create one in Tasks" hint
- Selected category chip shows a white 2px ring
- **Form integration:** `TaskForm` uses `react-hook-form` + Zod. Add `categoryId: z.string().optional()` to the schema. Control the chip picker with `setValue('categoryId', id)` + `watch('categoryId')` — do NOT manage it as separate `useState` outside the form, so `categoryId` is included in the form's submit payload automatically.

#### 4. Category badge on task cards

- Task list items and board cards already reference `task.category` — verify the existing board card (`BoardCard.tsx`) already renders it; update list item row to show a small colored dot + name if `task.category` is set.

### Data / Hooks

**New service** `frontend/src/services/categories.service.ts`:
```
getCategories()  → GET /api/categories
createCategory() → POST /api/categories  { name, color }
deleteCategory() → DELETE /api/categories/:id
```

**New hooks** `frontend/src/hooks/useCategories.ts`:
```
useCategories()        → ['categories'] query
useCreateCategory()    → invalidates ['categories']
useDeleteCategory()    → invalidates ['categories'] + ['tasks']
```

**Modify existing hooks** `frontend/src/hooks/useTasks.ts`:
- Pass `categoryId` query param when a category filter is active. Note: `useTasks` already supports `params?: Record<string,string>` — the change is just passing `{ categoryId }` from the Tasks page when a filter is active. No structural change to the hook or service is required.

**`frontend/src/types/task.types.ts`** — already contains `categoryId?: string` and `category?: { id: string; name: string; color: string }` on both `Task` and input types. No change needed; skip this file.

### UX Flows

**Create a category:**
1. Open Manage modal → type name, pick color → click Add → category appears in filter bar and task form chip list

**Assign a category to a task:**
1. Open create/edit task form → click a color chip in the Category row → chip gets white ring → save → task card shows colored badge

**Filter tasks by category:**
1. Click a category chip in the filter bar → task list refreshes showing only tasks in that category

**Delete a category:**
1. Open Manage modal → click ✕ next to a category → category removed, all tasks with that category show "no category"

---

## Feature 2: Streak Freeze Button

### Component changes (`frontend/src/components/dashboard/StreakWidget.tsx`)

- Add a "🧊 Use Freeze" button below the stats grid
- Button is **only shown** when `freezesAvailable > 0`
- Clicking the button opens a shadcn `AlertDialog` confirmation:
  - Title: "Use a streak freeze?"
  - Body: "This will protect your streak if you miss today. You have **N freeze(s)** remaining."
  - Cancel + "Use Freeze" (primary) buttons

### Hook / Service

**Modify** `frontend/src/services/streaks.service.ts`:
```
useFreeze() → POST /api/streaks/freeze
```

**Modify** `frontend/src/hooks/useStreaks.ts` (new hook):
```
useApplyFreeze()  → invalidates ['streaks'] on success
```

### UX Flow

1. Dashboard loads → StreakWidget shows "🧊 Use Freeze" if `freezesAvailable > 0`
2. User clicks button → AlertDialog opens: "Use a streak freeze? You have 2 remaining."
3. User clicks "Use Freeze" → POST /api/streaks/freeze → on success: toast "Freeze applied! Your streak is protected." + invalidate `['streaks']` and `['tasks']` queries → widget re-renders with `freezesAvailable - 1`
4. If 0 freezes remaining → button is hidden entirely

---

## Out of Scope

- Category rename / recolor (YAGNI — create + delete covers current need)
- Dedicated `/categories` route
- Category-level analytics changes (ProductivityByCategory chart already uses backend data)
- Streak freeze undo

---

## Implementation Order

1. `categories.service.ts` + `useCategories.ts` (data layer)
2. `ManageCategoriesModal.tsx`
3. `CategoryFilterBar.tsx` + wire into Tasks page
4. Modify `TaskForm.tsx` to add category chip picker
5. Update task list item to show category badge (verify BoardCard already handles it)
6. `useApplyFreeze` hook + `StreakWidget.tsx` freeze button + AlertDialog

---

## Files to Create

| File | Purpose |
|------|---------|
| `frontend/src/services/categories.service.ts` | API calls for categories |
| `frontend/src/hooks/useCategories.ts` | React Query hooks |
| `frontend/src/components/tasks/CategoryFilterBar.tsx` | Filter chips + Manage button |
| `frontend/src/components/tasks/ManageCategoriesModal.tsx` | Create/delete categories |

## Files to Modify

| File | Change |
|------|--------|
| `frontend/src/components/tasks/TaskForm.tsx` | Add category chip picker field |
| `frontend/src/components/tasks/TaskItem.tsx` (or list row) | Show category badge |
| `frontend/src/app/(app)/tasks/page.tsx` | Add CategoryFilterBar, pass `{ categoryId }` to useTasks when filter active |
| `frontend/src/services/streaks.service.ts` | Add `applyFreeze()` |
| `frontend/src/hooks/useStreaks.ts` | Add `useApplyFreeze()` |
| `frontend/src/components/dashboard/StreakWidget.tsx` | Add freeze button + AlertDialog |
