'use client'
import React from 'react'
import { DashboardGrid } from '@/components/dashboard/DashboardGrid'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

export default function DashboardPage() {
  return (
    <FadeContentAny className="p-4 md:p-6">
      <h1 className="text-2xl font-bold mb-6">
        <ShinyText>Dashboard</ShinyText>
      </h1>
      <DashboardGrid />
    </FadeContentAny>
  )
}
