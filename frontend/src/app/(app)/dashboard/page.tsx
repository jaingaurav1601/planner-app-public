import React from 'react'
import { DashboardGrid } from '@/components/dashboard/DashboardGrid'

export default function DashboardPage() {
  return (
    <div className="p-4 md:p-6">
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <DashboardGrid />
    </div>
  )
}
