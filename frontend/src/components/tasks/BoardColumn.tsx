'use client'

import React from 'react'
import { useDroppable } from '@dnd-kit/core'
import { BoardCard } from './BoardCard'
import type { Task } from '@/types/task.types'

interface BoardColumnProps {
  status: 'TODO' | 'IN_PROGRESS' | 'DONE'
  label: string
  tasks: Task[]
  onEdit?: (task: Task) => void
}

export function BoardColumn({ status, label, tasks, onEdit }: BoardColumnProps) {
  const { isOver, setNodeRef } = useDroppable({ id: status })

  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center gap-2 mb-3 px-1">
        <h3 className="text-sm font-semibold text-muted-foreground">{label}</h3>
        <span className="text-xs bg-[#1e2d40] text-muted-foreground px-2 py-0.5 rounded-full">
          {tasks.length}
        </span>
      </div>
      <div
        ref={setNodeRef}
        className={`bg-[#0d1420] border rounded-xl p-2 min-h-[200px] space-y-2 transition-colors ${
          isOver ? 'border-indigo-500/60' : 'border-[#1e2d40]'
        }`}
      >
        {tasks.length === 0 ? (
          <div className="flex items-center justify-center h-[180px] border border-dashed border-[#1e2d40] rounded-lg">
            <p className="text-xs text-muted-foreground">No tasks</p>
          </div>
        ) : (
          tasks.map((task) => <BoardCard key={task.id} task={task} onEdit={onEdit} />)
        )}
      </div>
    </div>
  )
}
