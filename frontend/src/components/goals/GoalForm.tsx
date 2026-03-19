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
import { EmojiPicker } from './EmojiPicker'

const goalSchema = z
  .object({
    title: z.string().min(1, 'Title is required'),
    type: z.enum(['DAILY', 'WEEKLY']),
    startDate: z.string().min(1, 'Start date is required'),
    targetDate: z.string().optional(),
    isRecurring: z.boolean(),
    habitIcon: z.string().optional(),
    track: z.enum(['FITNESS', 'PRODUCTIVITY']),
  })
  .superRefine((data, ctx) => {
    if (!data.isRecurring && !data.targetDate) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Target date is required', path: ['targetDate'] })
    }
  })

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
      targetDate: new Date(Date.now() + 86_400_000).toISOString().split('T')[0],
      isRecurring: false,
      habitIcon: '🎯',
      track: 'PRODUCTIVITY',
    },
  })

  const goalType = watch('type')
  const startDate = watch('startDate')
  const isRecurring = watch('isRecurring')
  const habitIcon = watch('habitIcon')

  useEffect(() => {
    if (goalType === 'WEEKLY' && !isRecurring) {
      const base = startDate || new Date().toISOString().split('T')[0]
      const target = new Date(base)
      target.setDate(target.getDate() + 7)
      setValue('targetDate', target.toISOString().split('T')[0])
    }
  }, [goalType, startDate, isRecurring, setValue])

  const onSubmit = async (values: GoalFormValues) => {
    try {
      await createGoal.mutateAsync({
        ...values,
        track: values.track,
        targetDate: values.isRecurring ? undefined : values.targetDate,
      })
      reset()
      onClose()
    } catch {
      // createGoal.error is populated by TanStack Query for display
    }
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

          {/* Recurring toggle */}
          <div className="flex items-center justify-between">
            <Label htmlFor="isRecurring">Repeat {goalType === 'DAILY' ? 'daily' : 'weekly'}</Label>
            <button
              id="isRecurring"
              type="button"
              role="switch"
              aria-checked={isRecurring}
              onClick={() => setValue('isRecurring', !isRecurring)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                isRecurring ? 'bg-violet-600' : 'bg-[#2a2f3d]'
              }`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isRecurring ? 'translate-x-6' : 'translate-x-1'
              }`} />
            </button>
          </div>

          {/* Fitness goal toggle — only when recurring */}
          {isRecurring && (
            <div className="flex items-center justify-between">
              <div>
                <Label htmlFor="track">Fitness goal</Label>
                <p className="text-xs text-muted-foreground mt-0.5">Earns Fitness XP instead of Productivity XP</p>
              </div>
              <button
                id="track"
                type="button"
                role="switch"
                aria-checked={watch('track') === 'FITNESS'}
                onClick={() => setValue('track', watch('track') === 'FITNESS' ? 'PRODUCTIVITY' : 'FITNESS')}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  watch('track') === 'FITNESS' ? 'bg-orange-500' : 'bg-[#2a2f3d]'
                }`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  watch('track') === 'FITNESS' ? 'translate-x-6' : 'translate-x-1'
                }`} />
              </button>
            </div>
          )}

          {/* Emoji picker — only when recurring */}
          {isRecurring && (
            <div className="space-y-1.5">
              <Label>Habit icon</Label>
              <EmojiPicker value={habitIcon ?? null} onChange={(e) => setValue('habitIcon', e)} />
            </div>
          )}

          {/* Target date — only when not recurring */}
          {!isRecurring && (
            <div className="space-y-1.5">
              <Label htmlFor="targetDate">Target date</Label>
              <Input id="targetDate" type="date" {...register('targetDate')} />
              {errors.targetDate && <p className="text-xs text-destructive">{errors.targetDate.message}</p>}
            </div>
          )}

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
