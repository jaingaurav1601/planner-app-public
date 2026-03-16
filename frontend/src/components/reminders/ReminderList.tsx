'use client'
import React from 'react'
import { format } from 'date-fns'
import type { Reminder } from '@/types/reminder.types'

interface ReminderListProps {
  reminders: Reminder[]
  onDelete?: (id: string) => void
}

export function ReminderList({ reminders, onDelete }: ReminderListProps) {
  if (reminders.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4 text-center">
        No reminders set yet.
      </p>
    )
  }

  return (
    <ul className="space-y-2">
      {reminders.map((reminder) => {
        const remindDate = new Date(reminder.remindAt)
        const isPast = remindDate < new Date()
        return (
          <li
            key={reminder.id}
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              reminder.sent || isPast ? 'opacity-60' : ''
            }`}
          >
            <div>
              <p className="font-medium">
                Reminder at{' '}
                <span className="text-muted-foreground">
                  {format(remindDate, 'MMM d, yyyy h:mm a')}
                </span>
              </p>
              {reminder.sent && (
                <p className="text-xs text-muted-foreground mt-0.5">Sent</p>
              )}
            </div>
            {onDelete && !reminder.sent && (
              <button
                type="button"
                onClick={() => onDelete(reminder.id)}
                className="text-xs text-destructive hover:underline ml-4"
              >
                Remove
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export default ReminderList
