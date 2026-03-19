'use client'

import React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useCreateTask, useUpdateTask } from '@/hooks/useTasks'
import type { Task } from '@/types/task.types'

const taskSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  dueDate: z.string().optional(),
})

type TaskFormValues = z.infer<typeof taskSchema>

interface TaskFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  initialTask?: Task
}

export function TaskForm({ open, onOpenChange, onSuccess, initialTask }: TaskFormProps) {
  const { mutate: createTask, isPending: isCreating } = useCreateTask()
  const { mutate: updateTask, isPending: isUpdating } = useUpdateTask()
  const isPending = isCreating || isUpdating
  const isEditing = !!initialTask

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskSchema),
    defaultValues: initialTask
      ? {
          title: initialTask.title,
          description: initialTask.description ?? '',
          priority: initialTask.priority,
          dueDate: initialTask.dueDate ? initialTask.dueDate.slice(0, 10) : '',
        }
      : { priority: 'MEDIUM' },
  })

  React.useEffect(() => {
    if (open) {
      reset(
        initialTask
          ? {
              title: initialTask.title,
              description: initialTask.description ?? '',
              priority: initialTask.priority,
              dueDate: initialTask.dueDate ? initialTask.dueDate.slice(0, 10) : '',
            }
          : { priority: 'MEDIUM', title: '', description: '', dueDate: '' }
      )
    }
  }, [open, initialTask, reset])

  const onSubmit = (values: TaskFormValues) => {
    const data = {
      title: values.title,
      description: values.description || undefined,
      priority: values.priority,
      dueDate: values.dueDate || undefined,
    }

    if (isEditing) {
      updateTask(
        { id: initialTask.id, data },
        {
          onSuccess: () => {
            onOpenChange(false)
            onSuccess?.()
          },
        }
      )
    } else {
      createTask(data, {
        onSuccess: () => {
          reset()
          onOpenChange(false)
          onSuccess?.()
        },
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Task' : 'New Task'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-2">
          <div>
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              type="text"
              placeholder="Task title"
              {...register('title')}
            />
            {errors.title && (
              <p className="text-destructive text-xs mt-1">{errors.title.message}</p>
            )}
          </div>

          <div>
            <Label htmlFor="task-description">Description</Label>
            <Input
              id="task-description"
              type="text"
              placeholder="Optional description"
              {...register('description')}
            />
          </div>

          <div>
            <Label htmlFor="task-priority">Priority</Label>
            <select
              id="task-priority"
              {...register('priority')}
              className="w-full border rounded px-3 py-2 text-sm bg-background"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>

          <div>
            <Label htmlFor="task-due-date">Due Date</Label>
            <Input
              id="task-due-date"
              type="date"
              {...register('dueDate')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                reset()
                onOpenChange(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (isEditing ? 'Saving...' : 'Creating...') : (isEditing ? 'Save Changes' : 'Create Task')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default TaskForm
