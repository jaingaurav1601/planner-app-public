'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { TaskList } from '@/components/tasks/TaskList'
import { TaskBoard } from '@/components/tasks/TaskBoard'
import { TaskFilters } from '@/components/tasks/TaskFilters'
import { TaskForm } from '@/components/tasks/TaskForm'
import { ViewToggle } from '@/components/tasks/ViewToggle'
import { useTasks } from '@/hooks/useTasks'
import { CategoryFilterBar } from '@/components/tasks/CategoryFilterBar'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

export default function TasksPage() {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<import('@/types/task.types').Task | undefined>(undefined)
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
  const [view, setView] = useState<'list' | 'board'>(() => {
    if (typeof window === 'undefined') return 'list'
    const stored = localStorage.getItem('planner-tasks-view')
    return stored === 'board' ? 'board' : 'list'
  })

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 400)
    return () => clearTimeout(timer)
  }, [searchInput])

  const handleViewChange = (v: 'list' | 'board') => {
    setView(v)
    localStorage.setItem('planner-tasks-view', v)
    if (v === 'board') setStatus('')
  }

  const params: Record<string, string> = {}
  if (debouncedSearch) params.search = debouncedSearch
  if (status && view !== 'board') params.status = status
  if (priority) params.priority = priority
  if (activeCategoryId) params.categoryId = activeCategoryId

  const { data, isLoading, isError } = useTasks(Object.keys(params).length > 0 ? params : undefined)

  return (
    <FadeContentAny className="p-4 md:p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">
          <ShinyText>Tasks</ShinyText>
        </h1>
        <div className="flex items-center gap-3">
          <ViewToggle view={view} onChange={handleViewChange} />
          <Button onClick={() => setIsFormOpen(true)}>+ New Task</Button>
        </div>
      </div>

      <CategoryFilterBar
        activeCategoryId={activeCategoryId}
        onCategoryChange={setActiveCategoryId}
      />

      <TaskFilters
        search={searchInput}
        status={status}
        priority={priority}
        onSearchChange={setSearchInput}
        onStatusChange={setStatus}
        onPriorityChange={setPriority}
        hideStatus={view === 'board'}
      />

      {isError && <p className="text-sm text-destructive mb-4">Failed to load tasks. Please try again.</p>}

      {view === 'list' ? (
        <TaskList tasks={data?.tasks ?? []} isLoading={isLoading} onEdit={(task) => { setEditingTask(task); setIsFormOpen(true) }} />
      ) : (
        <TaskBoard tasks={data?.tasks ?? []} isLoading={isLoading} onEdit={(task) => { setEditingTask(task); setIsFormOpen(true) }} />
      )}

      <TaskForm
        open={isFormOpen}
        onOpenChange={(open) => { setIsFormOpen(open); if (!open) setEditingTask(undefined) }}
        initialTask={editingTask}
      />
    </FadeContentAny>
  )
}
