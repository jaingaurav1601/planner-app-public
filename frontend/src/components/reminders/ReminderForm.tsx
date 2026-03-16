'use client'
import React from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCreateReminder } from '@/hooks/useReminders'

interface ReminderFormProps {
  taskId: string
  onCreated?: () => void
}

interface ReminderFormValues {
  remindAt: string
}

export function ReminderForm({ taskId, onCreated }: ReminderFormProps) {
  const createReminder = useCreateReminder()
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ReminderFormValues>()

  const onSubmit = async (values: ReminderFormValues) => {
    await createReminder.mutateAsync({ taskId, remindAt: new Date(values.remindAt).toISOString() })
    reset()
    onCreated?.()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex items-end gap-3">
      <div className="flex-1 space-y-1.5">
        <Label htmlFor={`remindAt-${taskId}`}>Set Reminder</Label>
        <Input
          id={`remindAt-${taskId}`}
          type="datetime-local"
          {...register('remindAt', { required: 'Please pick a date/time' })}
        />
        {errors.remindAt && (
          <p className="text-xs text-destructive">{errors.remindAt.message}</p>
        )}
      </div>
      <Button type="submit" disabled={createReminder.isPending}>
        {createReminder.isPending ? 'Saving…' : 'Add Reminder'}
      </Button>
    </form>
  )
}

export default ReminderForm
