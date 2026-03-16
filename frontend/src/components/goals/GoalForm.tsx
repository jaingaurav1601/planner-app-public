'use client'
import React, { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useCreateGoal } from '@/hooks/useGoals'

const goalSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    type: z.enum(['DAILY', 'WEEKLY']),
    startDate: z.string().min(1, 'Start date is required'),
    targetDate: z.string().min(1, 'Target date is required'),
  })
  .refine(
    (data) => new Date(data.targetDate) >= new Date(data.startDate),
    { message: 'Target date must be on or after start date', path: ['targetDate'] }
  )

type GoalFormValues = z.infer<typeof goalSchema>

interface GoalFormProps {
  open: boolean
  onClose: () => void
}

export function GoalForm({ open, onClose }: GoalFormProps) {
  const createGoal = useCreateGoal()

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: {
      type: 'DAILY',
      startDate: new Date().toISOString().split('T')[0],
      targetDate: new Date().toISOString().split('T')[0],
    },
  })

  const goalType = watch('type')
  const startDate = watch('startDate')

  useEffect(() => {
    if (goalType === 'WEEKLY') {
      const base = startDate || new Date().toISOString().split('T')[0]
      const target = new Date(base)
      target.setDate(target.getDate() + 7)
      setValue('targetDate', target.toISOString().split('T')[0])
    }
  }, [goalType, startDate, setValue])

  const onSubmit = async (values: GoalFormValues) => {
    await createGoal.mutateAsync(values)
    reset()
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Goal</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" {...register('title')} placeholder="e.g. Complete morning routine" />
            {errors.title && <p className="text-xs text-destructive">{errors.title.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="type">Type</Label>
            <select
              id="type"
              {...register('type')}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
            </select>
            {errors.type && <p className="text-xs text-destructive">{errors.type.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="startDate">Start Date</Label>
            <Input id="startDate" type="date" {...register('startDate')} />
            {errors.startDate && <p className="text-xs text-destructive">{errors.startDate.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="targetDate">Target Date</Label>
            <Input id="targetDate" type="date" {...register('targetDate')} />
            {errors.targetDate && <p className="text-xs text-destructive">{errors.targetDate.message}</p>}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || createGoal.isPending}>
              {createGoal.isPending ? 'Creating…' : 'Create Goal'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default GoalForm
