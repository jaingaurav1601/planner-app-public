'use client'
import React from 'react'
import { DashboardGrid } from '@/components/dashboard/DashboardGrid'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'

export default function DashboardPage() {
  return (
    <FadeContent className="p-4 md:p-6">
      <h1 className="text-2xl font-bold mb-6">
        <ShinyText>Dashboard</ShinyText>
      </h1>
      <DashboardGrid />
    </FadeContent>
  )
}
