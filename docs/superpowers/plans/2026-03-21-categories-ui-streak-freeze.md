# Categories UI + Streak Freeze Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a category filter bar + manage modal to the Tasks page, a category chip picker to the task form, and a "Use Freeze" button to the StreakWidget.

**Architecture:** All backend APIs already exist — this is pure frontend work. Categories are managed inline on the Tasks page (filter bar + modal). Category selection in the task form uses react-hook-form `setValue`/`watch` to avoid uncontrolled state. The streak freeze button lives inside StreakWidget with a shadcn AlertDialog.

**Tech Stack:** Next.js 16, React Query (TanStack), react-hook-form + Zod, shadcn/ui, sonner (toast), TypeScript

**Spec:** `docs/superpowers/specs/2026-03-21-categories-ui-streak-freeze-design.md`

---

## Prerequisites

```bash
cd frontend && npx shadcn@latest add alert-dialog
```

Verify `frontend/src/components/ui/alert-dialog.tsx` now exists before starting Task 6.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `frontend/src/services/categories.service.ts` | **Create** | API calls: getCategories, createCategory, deleteCategory |
| `frontend/src/hooks/useCategories.ts` | **Create** | React Query hooks wrapping categories service |
| `frontend/src/components/tasks/CategoryFilterBar.tsx` | **Create** | Filter chip bar + "Manage" button for Tasks page |
| `frontend/src/components/tasks/ManageCategoriesModal.tsx` | **Create** | Create/delete categories modal |
| `frontend/src/components/tasks/TaskForm.tsx` | **Modify** | Add categoryId chip picker using setValue/watch |
| `frontend/src/app/(app)/tasks/page.tsx` | **Modify** | Add CategoryFilterBar, wire activeCategoryId into params |
| `frontend/src/services/streaks.service.ts` | **Modify** | Add applyFreeze() function |
| `frontend/src/hooks/useStreaks.ts` | **Modify** | Add useApplyFreeze() mutation hook |
| `frontend/src/components/dashboard/StreakWidget.tsx` | **Modify** | Add freeze button + AlertDialog |

**Do NOT modify:** `task.types.ts` (already has `categoryId?` and `category?`), `useTasks.ts` (already accepts `params?: Record<string,string>`), `tasks.service.ts` (already passes params through).

---

## Task 1: Categories service + hooks (data layer)

**Files:**
- Create: `frontend/src/services/categories.service.ts`
- Create: `frontend/src/hooks/useCategories.ts`

- [ ] **Step 1.1: Create categories service**

```typescript
// frontend/src/services/categories.service.ts
import api from '@/lib/api'
import type { ApiResponse } from '@/types/api.types'

export interface Category {
  id: string
  name: string
  color: string
}

export const categoriesService = {
  getCategories: async (): Promise<Category[]> => {
    const { data } = await api.get<ApiResponse<{ categories: Category[] }>>('/api/categories')
    return data.data.categories
  },

  createCategory: async (input: { name: string; color: string }): Promise<Category> => {
    const { data } = await api.post<ApiResponse<{ category: Category }>>('/api/categories', input)
    return data.data.category
  },

  deleteCategory: async (id: string): Promise<void> => {
    await api.delete(`/api/categories/${id}`)
  },
}
```

- [ ] **Step 1.2: Create categories hooks**

```typescript
// frontend/src/hooks/useCategories.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { categoriesService, type Category } from '@/services/categories.service'

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesService.getCategories(),
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { name: string; color: string }) =>
      categoriesService.createCategory(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['categories'] }),
  })
}

export function useDeleteCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => categoriesService.deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['categories'] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
    },
  })
}
```

- [ ] **Step 1.3: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit 2>&1 | head -30
```

Expected: no errors related to the new files.

- [ ] **Step 1.4: Commit**

```bash
git add frontend/src/services/categories.service.ts frontend/src/hooks/useCategories.ts
git commit -m "feat(categories): add categories service and React Query hooks"
```

---

## Task 2: Manage Categories Modal

**Files:**
- Create: `frontend/src/components/tasks/ManageCategoriesModal.tsx`

- [ ] **Step 2.1: Create ManageCategoriesModal**

```typescript
// frontend/src/components/tasks/ManageCategoriesModal.tsx
'use client'

import React, { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCategories, useCreateCategory, useDeleteCategory } from '@/hooks/useCategories'
import { toast } from 'sonner'

const COLOR_PALETTE = [
  '#6366f1', '#10b981', '#f59e0b', '#ef4444',
  '#3b82f6', '#8b5cf6', '#ec4899', '#64748b',
]

interface ManageCategoriesModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ManageCategoriesModal({ open, onOpenChange }: ManageCategoriesModalProps) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLOR_PALETTE[0])
  const [error, setError] = useState('')

  const { data: categories = [] } = useCategories()
  const createCategory = useCreateCategory()
  const deleteCategory = useDeleteCategory()

  const handleCreate = async () => {
    const trimmed = name.trim()
    if (!trimmed) return
    setError('')
    try {
      await createCategory.mutateAsync({ name: trimmed, color })
      setName('')
      setColor(COLOR_PALETTE[0])
      toast.success(`Category "${trimmed}" created`)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Failed to create category')
    }
  }

  const handleDelete = async (id: string, categoryName: string) => {
    await deleteCategory.mutateAsync(id)
    toast.success(`Category "${categoryName}" deleted`)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Manage Categories</DialogTitle>
        </DialogHeader>

        {/* Create row */}
        <div className="flex gap-2 mt-2">
          <Input
            placeholder="Category name"
            value={name}
            onChange={(e) => { setName(e.target.value); setError('') }}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            maxLength={50}
            className="flex-1"
          />
          <div className="flex gap-1 items-center">
            {COLOR_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className="w-5 h-5 rounded-full border-2 transition-all"
                style={{
                  backgroundColor: c,
                  borderColor: color === c ? 'white' : 'transparent',
                }}
              />
            ))}
          </div>
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={!name.trim() || createCategory.isPending}
          >
            Add
          </Button>
        </div>
        {error && <p className="text-xs text-destructive mt-1">{error}</p>}

        {/* Category list */}
        <div className="mt-3 space-y-2 max-h-60 overflow-y-auto">
          {categories.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">No categories yet</p>
          )}
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                <span className="text-sm">{cat.name}</span>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(cat.id, cat.name)}
                className="text-destructive hover:text-destructive/80 text-sm px-1"
                disabled={deleteCategory.isPending}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
```

- [ ] **Step 2.2: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 2.3: Commit**

```bash
git add frontend/src/components/tasks/ManageCategoriesModal.tsx
git commit -m "feat(categories): add ManageCategoriesModal component"
```

---

## Task 3: Category Filter Bar + wire into Tasks page

**Files:**
- Create: `frontend/src/components/tasks/CategoryFilterBar.tsx`
- Modify: `frontend/src/app/(app)/tasks/page.tsx`

- [ ] **Step 3.1: Create CategoryFilterBar**

```typescript
// frontend/src/components/tasks/CategoryFilterBar.tsx
'use client'

import React, { useState } from 'react'
import { useCategories } from '@/hooks/useCategories'
import { ManageCategoriesModal } from './ManageCategoriesModal'

interface CategoryFilterBarProps {
  activeCategoryId: string | null
  onCategoryChange: (id: string | null) => void
}

export function CategoryFilterBar({ activeCategoryId, onCategoryChange }: CategoryFilterBarProps) {
  const { data: categories = [] } = useCategories()
  const [manageOpen, setManageOpen] = useState(false)

  return (
    <>
      <div className="flex items-center gap-2 flex-wrap mb-4">
        {/* All chip */}
        <button
          type="button"
          onClick={() => onCategoryChange(null)}
          className="rounded-full px-3 py-1 text-xs font-medium transition-all border"
          style={
            activeCategoryId === null
              ? { backgroundColor: '#6366f1', color: 'white', borderColor: '#6366f1' }
              : { backgroundColor: 'transparent', color: '#94a3b8', borderColor: '#334155' }
          }
        >
          All
        </button>

        {/* Category chips */}
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onCategoryChange(activeCategoryId === cat.id ? null : cat.id)}
            className="rounded-full px-3 py-1 text-xs font-medium transition-all border-2"
            style={{
              backgroundColor: cat.color,
              color: 'white',
              borderColor: activeCategoryId === cat.id ? 'white' : 'transparent',
            }}
          >
            {cat.name}
          </button>
        ))}

        {/* Manage button */}
        <button
          type="button"
          onClick={() => setManageOpen(true)}
          className="ml-auto rounded-md px-3 py-1 text-xs border border-border text-muted-foreground hover:text-foreground transition-colors"
        >
          ⚙️ Manage
        </button>
      </div>

      <ManageCategoriesModal open={manageOpen} onOpenChange={setManageOpen} />
    </>
  )
}
```

- [ ] **Step 3.2: Read tasks/page.tsx to understand current structure**

```bash
cat "frontend/src/app/(app)/tasks/page.tsx"
```

The file has a `params` object built from state variables, then passed to `useTasks`. You'll add `activeCategoryId` state and a `categoryId` entry to that params object.

- [ ] **Step 3.3: Wire CategoryFilterBar into Tasks page**

In `frontend/src/app/(app)/tasks/page.tsx`:

1. Add import at the top:
```typescript
import { CategoryFilterBar } from '@/components/tasks/CategoryFilterBar'
```

2. Add state inside `TasksPage`:
```typescript
const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
```

3. Add to params object (just after the existing params lines):
```typescript
if (activeCategoryId) params.categoryId = activeCategoryId
```

4. Add `<CategoryFilterBar>` between the header div and `<TaskFilters>`:
```tsx
<CategoryFilterBar
  activeCategoryId={activeCategoryId}
  onCategoryChange={setActiveCategoryId}
/>
```

- [ ] **Step 3.4: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 3.5: Start dev server and manually verify**

```bash
cd frontend && npm run dev
```

Open http://localhost:3000/tasks — you should see:
- "All" chip + any existing categories as colored chips
- "⚙️ Manage" button on the right
- Clicking "⚙️ Manage" opens the modal
- Creating a category → chip appears in filter bar
- Clicking a category chip → tasks filtered (or empty if none assigned)
- Deleting a category → chip disappears

- [ ] **Step 3.6: Commit**

```bash
git add frontend/src/components/tasks/CategoryFilterBar.tsx frontend/src/app/(app)/tasks/page.tsx
git commit -m "feat(categories): add CategoryFilterBar and wire into Tasks page"
```

---

## Task 4: Category chip picker in TaskForm

**Files:**
- Modify: `frontend/src/components/tasks/TaskForm.tsx`

- [ ] **Step 4.1: Read TaskForm to understand current schema and form structure**

```bash
cat "frontend/src/components/tasks/TaskForm.tsx"
```

Look for:
- The `formSchema` Zod object — you'll add `categoryId: z.string().optional()` to it
- The `defaultValues` in `useForm` — add `categoryId: initialTask?.categoryId ?? undefined`
- Where to insert the new field (after `priority`, before the submit button)

- [ ] **Step 4.2: Add categoryId to Zod schema**

Find the `formSchema` definition and add:
```typescript
categoryId: z.string().optional(),
```

- [ ] **Step 4.3: Add categoryId to defaultValues**

In the `useForm` call, add to `defaultValues`:
```typescript
categoryId: initialTask?.categoryId ?? undefined,
```

- [ ] **Step 4.4: Add category chip picker field**

Add these imports at the top if not present:
```typescript
import { useCategories } from '@/hooks/useCategories'
```

Inside `TaskForm`, add before the existing `useCreateTask` / `useUpdateTask` calls:
```typescript
const { data: categories = [] } = useCategories()
```

Inside the form JSX, add the Category field after the Priority field:
```tsx
{/* Category */}
<div className="space-y-2">
  <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
    Category
  </label>
  {categories.length === 0 ? (
    <p className="text-xs text-muted-foreground">
      No categories yet — create one on the Tasks page.
    </p>
  ) : (
    <div className="flex flex-wrap gap-2">
      {categories.map((cat) => {
        const isSelected = watch('categoryId') === cat.id
        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => setValue('categoryId', isSelected ? undefined : cat.id)}
            className="rounded-full px-3 py-1 text-xs font-medium transition-all border-2"
            style={{
              backgroundColor: cat.color,
              color: 'white',
              borderColor: isSelected ? 'white' : 'transparent',
            }}
          >
            {cat.name}
          </button>
        )
      })}
      <button
        type="button"
        onClick={() => setValue('categoryId', undefined)}
        className="rounded-full px-3 py-1 text-xs border border-dashed border-border text-muted-foreground"
        style={!watch('categoryId') ? { borderColor: 'white' } : undefined}
      >
        none
      </button>
    </div>
  )}
</div>
```

**Note:** `watch` and `setValue` are from `useForm`. Ensure they are destructured: `const { ..., watch, setValue } = useForm(...)`.

- [ ] **Step 4.5: Ensure categoryId is included in submit payload**

In the `onSubmit` handler, `categoryId` will already be included since it's part of the Zod schema and form values. No extra change needed — verify the existing mutation call passes the full form values object.

- [ ] **Step 4.6: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 4.7: Manual verify**

In the running dev server:
- Open Tasks page → click "+ New Task"
- Category row should appear with colored chips (if categories exist)
- Click a chip → white border ring appears
- Click again → deselected
- Submit → task saved with categoryId
- Edit task → category pre-selected correctly

- [ ] **Step 4.8: Commit**

```bash
git add frontend/src/components/tasks/TaskForm.tsx
git commit -m "feat(categories): add category chip picker to TaskForm"
```

---

## Task 5: Category badge on task list items

**Files:**
- Modify: task list item component (find the file that renders individual task rows in list view)

- [ ] **Step 5.1: Locate the list item component**

```bash
ls frontend/src/components/tasks/
```

Look for `TaskItem.tsx`, `TaskListItem.tsx`, or `TaskList.tsx`. The component that renders each individual task row in list view.

- [ ] **Step 5.2: Read the component and find where task metadata is displayed**

Look for where `priority` badge or `dueDate` is shown — add the category badge nearby.

- [ ] **Step 5.3: Add category badge**

If the task has `task.category`, render a colored pill next to the existing metadata:
```tsx
{task.category && (
  <span
    className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium text-white"
    style={{ backgroundColor: task.category.color }}
  >
    {task.category.name}
  </span>
)}
```

- [ ] **Step 5.4: Verify BoardCard already renders category**

```bash
grep -n "category" frontend/src/components/tasks/BoardCard.tsx
```

If it already renders `task.category`, no change needed. If not, add the same badge pattern.

- [ ] **Step 5.5: Verify TypeScript compiles + manual check**

```bash
cd frontend && npx tsc --noEmit 2>&1 | head -30
```

Assign a category to a task via the form → it should show a colored badge on the task card.

- [ ] **Step 5.6: Commit**

```bash
git add frontend/src/components/tasks/
git commit -m "feat(categories): show category badge on task list items"
```

---

## Task 6: Streak Freeze button

**Files:**
- Modify: `frontend/src/services/streaks.service.ts`
- Modify: `frontend/src/hooks/useStreaks.ts` (if it exists, else create it)
- Modify: `frontend/src/components/dashboard/StreakWidget.tsx`

- [ ] **Step 6.1: Install AlertDialog (prerequisite)**

```bash
cd frontend && npx shadcn@latest add alert-dialog
```

Verify `frontend/src/components/ui/alert-dialog.tsx` exists.

- [ ] **Step 6.2: Add applyFreeze to streaks service**

In `frontend/src/services/streaks.service.ts`, add after `getStreaks`:

```typescript
applyFreeze: async (): Promise<void> => {
  await api.post('/api/streaks/freeze')
},
```

- [ ] **Step 6.3: Add useApplyFreeze hook**

Check if `frontend/src/hooks/useStreaks.ts` exists:
```bash
ls frontend/src/hooks/useStreaks.ts 2>/dev/null || echo "DOES NOT EXIST"
```

**If the file exists**, add to it:
```typescript
export function useApplyFreeze() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => streaksService.applyFreeze(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['streaks'] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Freeze applied! Your streak is protected.')
    },
  })
}
```

**If the file does not exist**, create it:
```typescript
// frontend/src/hooks/useStreaks.ts
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { streaksService } from '@/services/streaks.service'

export function useApplyFreeze() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => streaksService.applyFreeze(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['streaks'] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Freeze applied! Your streak is protected.')
    },
  })
}
```

- [ ] **Step 6.4: Add freeze button + AlertDialog to StreakWidget**

In `frontend/src/components/dashboard/StreakWidget.tsx`:

1. Add imports:
```typescript
import { useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useApplyFreeze } from '@/hooks/useStreaks'
```

2. Update the component to accept `onFreezeApplied` optionally (or just wire internally). The simplest approach — manage the dialog state inside the component:

```typescript
export function StreakWidget({ currentStreak, longestStreak, freezesAvailable }: StreakWidgetProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const applyFreeze = useApplyFreeze()

  const handleConfirmFreeze = async () => {
    await applyFreeze.mutateAsync()
    setConfirmOpen(false)
  }

  return (
    <Card className="bg-gradient-to-br from-[#111827] to-[#1a1040] border border-[#1e2d40] rounded-xl">
      {/* ... existing CardHeader and CardContent ... */}

      {/* Add inside CardContent, after the stats grid: */}
      {freezesAvailable > 0 && (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="mt-4 w-full rounded-md border border-border px-3 py-2 text-sm text-blue-300 hover:text-blue-200 transition-colors text-center"
        >
          🧊 Use Freeze
        </button>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Use a streak freeze?</AlertDialogTitle>
            <AlertDialogDescription>
              This will protect your streak if you miss today. You have{' '}
              <strong>{freezesAvailable} freeze{freezesAvailable !== 1 ? 's' : ''}</strong> remaining.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmFreeze}
              disabled={applyFreeze.isPending}
            >
              Use Freeze
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
```

**Implementation note:** Keep the existing JSX inside Card intact and only add the button + AlertDialog. Don't restructure the existing render.

- [ ] **Step 6.5: Verify TypeScript compiles**

```bash
cd frontend && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 6.6: Manual verify**

In the running dev server:
- Dashboard → StreakWidget → "🧊 Use Freeze" button visible (if freezesAvailable > 0)
- Click → AlertDialog shows freeze count
- Cancel → dialog closes, nothing changes
- Confirm → toast "Freeze applied! Your streak is protected." + freezesAvailable updates

If `freezesAvailable === 0`, the button should not be visible.

- [ ] **Step 6.7: Commit**

```bash
git add frontend/src/services/streaks.service.ts \
        frontend/src/hooks/useStreaks.ts \
        frontend/src/components/dashboard/StreakWidget.tsx
git commit -m "feat(streak): add Use Freeze button with confirmation dialog"
```

---

## Task 7: Deploy and smoke test

- [ ] **Step 7.1: Build check**

```bash
cd frontend && npm run build 2>&1 | tail -20
```

Expected: build succeeds with no type errors.

- [ ] **Step 7.2: Deploy frontend**

```bash
cd frontend && vercel --prod
```

- [ ] **Step 7.3: Smoke test on production**

1. Log in → Tasks page → category filter bar visible
2. Create a category via Manage modal
3. Create a task, assign the category
4. Task shows category badge
5. Filter bar chip filters task list
6. Dashboard → StreakWidget → "Use Freeze" button visible (if freezes > 0)

- [ ] **Step 7.4: Final commit / tag if needed**

No additional commit unless hotfixes were needed.
