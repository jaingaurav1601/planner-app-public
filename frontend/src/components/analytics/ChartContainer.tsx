'use client'
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

interface ChartContainerProps {
  title: string
  isLoading?: boolean
  children: React.ReactNode
}

function SkeletonBar({ width }: { width: string }) {
  return <div className={`h-4 rounded bg-muted animate-pulse ${width}`} />
}

export function ChartContainer({ title, isLoading, children }: ChartContainerProps) {
  return (
    <Card className="hover:shadow-lg transition-shadow hover:[box-shadow:0_0_0_1px_hsl(var(--border)),0_8px_24px_-4px_rgba(0,0,0,0.12)]">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3 py-4">
            <SkeletonBar width="w-full" />
            <SkeletonBar width="w-4/5" />
            <SkeletonBar width="w-3/5" />
            <SkeletonBar width="w-4/5" />
            <SkeletonBar width="w-2/3" />
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}

export default ChartContainer
