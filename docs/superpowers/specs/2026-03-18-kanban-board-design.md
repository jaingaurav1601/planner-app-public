# Kanban Board Design Spec

## Goal

Add a Kanban board view to the existing `/tasks` page. Users switch between a list view (current) and a board view that groups tasks into status columns with drag-and-drop to change status.

## Approach

Frontend-only enhancement — no backend or schema changes. The existing `PATCH /api/tasks/:id` endpoint accepts `{ status }` and is used unchanged. A view toggle stored in localStorage persists the user's preference.

DnD library: `@dnd-kit/core` + `@dnd-kit/sortable` — hooks-based, accessible, ~10KB gzipped, TypeScript-first.

---

## Architecture

### Modified Files

| File | Change |
|---|---|
| `frontend/src/app/(app)/tasks/page.tsx` | Add ViewToggle; conditionally render TaskList or TaskBoard; clear status filter when switching to board |
| `frontend/src/hooks/useTasks.ts` | Add `useUpdateTask` mutation |
| `frontend/src/services/tasks.service.ts` | Widen `updateTask` signature to accept `status` field |
| `frontend/src/types/task.types.ts` | Add `UpdateTaskInput` type that includes `status?: TaskStatus` |
| `frontend/src/components/tasks/TaskFilters.tsx` | Add `hideStatus?: boolean` prop |

### New Files

| File | Purpose |
|---|---|
| `frontend/src/components/tasks/ViewToggle.tsx` | List/Board icon toggle — reads/writes `planner-tasks-view` in localStorage |
| `frontend/src/components/tasks/TaskBoard.tsx` | `DndContext` wrapper — groups tasks into 3 `BoardColumn` components |
| `frontend/src/components/tasks/BoardColumn.tsx` | Droppable column — status header, task count, list of `BoardCard`s, empty placeholder |
| `frontend/src/components/tasks/BoardCard.tsx` | Draggable card — compact task display (title, priority badge, due date) |

---

## Type Changes

### `task.types.ts` — add `UpdateTaskInput`

```ts
export interface UpdateTaskInput {
  title?: string
  description?: string | null
  priority?: Priority
  status?: TaskStatus
  categoryId?: string | null
  scheduledAt?: string | null
  dueDate?: string | null
}
```

### `tasks.service.ts` — widen `updateTask` signature

```ts
updateTask: async (id: string, input: UpdateTaskInput) => {
  const { data } = await api.patch<ApiResponse<{ task: Task }>>(`/api/tasks/${id}`, input)
  return data.data
},
```

---

## Component Contracts

### `ViewToggle`

```tsx
interface ViewToggleProps {
  view: 'list' | 'board'
  onChange: (view: 'list' | 'board') => void
}
```

Icons: list icon for list view, kanban/grid icon for board view. Highlight the active view.

### `TaskBoard`

```tsx
interface TaskBoardProps {
  tasks: Task[]
  isLoading?: boolean
}
```

Groups tasks internally by status. Wraps with `@dnd-kit/core` `DndContext`. On `onDragEnd`, fires `useUpdateTask` mutation.

Columns shown: TODO, IN_PROGRESS, DONE. CANCELLED tasks are excluded.

### `BoardColumn`

```tsx
interface BoardColumnProps {
  status: 'TODO' | 'IN_PROGRESS' | 'DONE'
  label: string        // "To Do" | "In Progress" | "Done"
  tasks: Task[]
}
```

Uses `useDroppable` from `@dnd-kit/core` with `id={status}`. Shows `tasks.length` badge in header. Empty state: dashed border placeholder.

### `BoardCard`

```tsx
interface BoardCardProps {
  task: Task
}
```

Uses `useDraggable` from `@dnd-kit/core` with `id={task.id}` **and `data={{ status: task.status }}`** (required so `onDragEnd` can check the source column). Displays: title, `TaskPriorityBadge`, due date (if present), category color dot (if present). No delete button (delete stays in list view).

---

## New Hook: `useUpdateTask`

Added to `frontend/src/hooks/useTasks.ts`. Imports `UpdateTaskInput` from task types.

```ts
export function useUpdateTask() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTaskInput }) =>
      tasksService.updateTask(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: ['tasks'] })
      const prevEntries = queryClient.getQueriesData<{ tasks?: Task[] }>({ queryKey: ['tasks'] })
      queryClient.setQueriesData({ queryKey: ['tasks'] }, (old: unknown) => {
        const oldData = old as { tasks?: Task[] } | undefined
        if (!oldData?.tasks) return old
        return {
          ...oldData,
          tasks: oldData.tasks.map((t) => (t.id === id ? { ...t, ...data } : t)),
        }
      })
      return { prevEntries }
    },
    onError: (_err, _vars, ctx) => {
      ctx?.prevEntries?.forEach(([key, val]) => queryClient.setQueryData(key, val))
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
    },
  })
}
```

---

## Data Flow

```
useTasks(params) → TasksResponse { tasks[] }
  ↓
TaskBoard groups by status:
  TODO        ← tasks.filter(t => t.status === 'TODO')
  IN_PROGRESS ← tasks.filter(t => t.status === 'IN_PROGRESS')
  DONE        ← tasks.filter(t => t.status === 'DONE')

onDragEnd({ active, over }):
  const sourceStatus = active.data.current?.status  // set via data={{ status }} in BoardCard
  if (!over || over.id === sourceStatus) → noop (same column or no target)
  else → useUpdateTask({ id: active.id as string, data: { status: over.id as TaskStatus } })
    → optimistic update in cache
    → PATCH /api/tasks/:id { status }
    → rollback on error, invalidate on settled
```

---

## View Persistence

```ts
// In tasks/page.tsx
const [view, setView] = useState<'list' | 'board'>(() => {
  if (typeof window === 'undefined') return 'list'
  const stored = localStorage.getItem('planner-tasks-view')
  return stored === 'board' ? 'board' : 'list'   // explicit check, no unsafe cast
})

const handleViewChange = (v: 'list' | 'board') => {
  setView(v)
  localStorage.setItem('planner-tasks-view', v)
  if (v === 'board') setStatus('')   // clear status filter — columns represent status in board mode
}
```

---

## Filter Interaction

- Board view respects search and priority filters (passed to `useTasks`)
- Status filter is hidden in board view (status is represented by columns)
- `TaskFilters` receives a `hideStatus?: boolean` prop
- When switching to board view, `status` state is reset to `''` so no hidden filter silently constrains columns
- When switching back to list view, status filter starts empty (user can re-apply)

---

## Styling

Follows dark theme (`#0a0f1e` background, `#111827` cards, `#6366f1` indigo accent):

- Column background: `bg-[#0d1420]` (slightly darker than page)
- Column border: `border border-[#1e2d40] rounded-xl`
- Column header: status label + count badge in `bg-[#1e2d40]` pill
- Active drag overlay: slight scale up + shadow
- Drop target: `border-indigo-500/60` highlight
- Empty column: `border-dashed border-[#1e2d40]` with muted "No tasks" text
- Mobile (<md): columns stack vertically, full width

---

## Out of Scope

- Within-column card reordering (no sort_order field exists)
- Custom column names or adding/removing columns
- Moving tasks to CANCELLED via drag
- Any backend changes

---

## Testing

- `cd frontend && npx tsc --noEmit` — zero type errors
- `cd frontend && npm test` — zero regressions; add tests for `useUpdateTask` and `ViewToggle`
- Manual: toggle list/board, verify layout; drag cards, verify status updates reflected in list view
- Manual: refresh, verify board view persists
- Manual: apply search/priority filters in board view, verify columns filter correctly
- Manual: set status filter in list mode, switch to board — verify all columns show tasks (not just filtered status)
- Manual: mobile viewport — columns stack vertically
