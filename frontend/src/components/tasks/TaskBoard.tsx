'use client'

import React from 'react'
import { DndContext, DragEndEvent, DragOverlay, PointerSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core'
import { BoardColumn } from './BoardColumn'
import { BoardCard } from './BoardCard'
import { useUpdateTask } from '@/hooks/useTasks'
import type { Task, TaskStatus } from '@/types/task.types'

const COLUMNS: { status: 'TODO' | 'IN_PROGRESS' | 'DONE'; label: string }[] = [
  { status: 'TODO', label: 'To Do' },
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'DONE', label: 'Done' },
]

interface TaskBoardProps {
  tasks: Task[]
  isLoading?: boolean
  onEdit?: (task: Task) => void
}

export function TaskBoard({ tasks, isLoading, onEdit }: TaskBoardProps) {
  const { mutate: updateTask } = useUpdateTask()
  const [activeTask, setActiveTask] = React.useState<Task | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
  )

  const grouped = React.useMemo(() => {
    const map: Record<string, Task[]> = { TODO: [], IN_PROGRESS: [], DONE: [] }
    for (const task of tasks) {
      if (task.status === 'CANCELLED') continue
      if (map[task.status]) {
        map[task.status].push(task)
      }
    }
    return map
  }, [tasks])

  function handleDragStart(event: { active: { id: string | number } }) {
    const task = tasks.find((t) => t.id === String(event.active.id))
    setActiveTask(task ?? null)
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveTask(null)
    const { active, over } = event
    if (!over) return

    const sourceStatus = active.data.current?.status as TaskStatus | undefined
    const targetStatus = over.id as TaskStatus

    if (!sourceStatus || sourceStatus === targetStatus) return

    updateTask({ id: String(active.id), data: { status: targetStatus } })
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-[300px] bg-[#0d1420] animate-pulse rounded-xl" />
        ))}
      </div>
    )
  }

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COLUMNS.map((col) => (
          <BoardColumn
            key={col.status}
            status={col.status}
            label={col.label}
            tasks={grouped[col.status]}
            onEdit={onEdit}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTask ? (
          <div className="rotate-2 scale-105">
            <BoardCard task={activeTask} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}
