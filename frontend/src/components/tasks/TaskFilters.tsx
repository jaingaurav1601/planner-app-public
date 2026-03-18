'use client'

import React from 'react'
import { Input } from '@/components/ui/input'

interface TaskFiltersProps {
  search: string
  status: string
  priority: string
  onSearchChange: (value: string) => void
  onStatusChange: (value: string) => void
  onPriorityChange: (value: string) => void
  hideStatus?: boolean
}

export function TaskFilters({
  search,
  status,
  priority,
  onSearchChange,
  onStatusChange,
  onPriorityChange,
  hideStatus,
}: TaskFiltersProps) {
  return (
    <div className="flex flex-wrap gap-3 mb-4">
      <Input
        type="text"
        placeholder="Search tasks..."
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        className="max-w-xs"
        aria-label="Search tasks"
      />
      {!hideStatus && (
        <select
          value={status}
          onChange={(e) => onStatusChange(e.target.value)}
          className="border rounded px-3 py-1 text-sm bg-background"
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          <option value="TODO">To Do</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="DONE">Done</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      )}
      <select
        value={priority}
        onChange={(e) => onPriorityChange(e.target.value)}
        className="border rounded px-3 py-1 text-sm bg-background"
        aria-label="Filter by priority"
      >
        <option value="">All Priorities</option>
        <option value="LOW">Low</option>
        <option value="MEDIUM">Medium</option>
        <option value="HIGH">High</option>
        <option value="URGENT">Urgent</option>
      </select>
    </div>
  )
}

export default TaskFilters
