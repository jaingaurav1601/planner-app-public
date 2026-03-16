import React from 'react'
import { render, screen } from '@testing-library/react'
import { ReminderList } from '../ReminderList'

describe('ReminderList', () => {
  it('renders list of reminders', () => {
    const reminders = [
      {
        id: '1',
        taskId: 'task1',
        remindAt: new Date(Date.now() + 3600000).toISOString(),
        sent: false,
        createdAt: new Date().toISOString(),
      },
    ]
    render(<ReminderList reminders={reminders} />)
    expect(screen.getByText(/remind/i)).toBeInTheDocument()
  })

  it('renders empty state when no reminders', () => {
    render(<ReminderList reminders={[]} />)
    expect(screen.getByText(/no reminders/i)).toBeInTheDocument()
  })
})
