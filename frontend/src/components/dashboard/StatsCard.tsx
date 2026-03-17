'use client'
import React from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
// @ts-ignore
import GlareHover from '@/components/reactbits/GlareHover'

interface StatsCardProps {
  title: string
  value: number | string
  subtitle?: string
  icon?: React.ReactNode
}

export function StatsCard({ title, value, subtitle, icon }: StatsCardProps) {
  return (
    <GlareHover className="rounded-xl" borderRadius="12px">
      <Card className="bg-[#111827] border border-[#1e2d40] rounded-xl">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-slate-400 flex items-center gap-2">
            {icon && <span>{icon}</span>}
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold text-white" style={{ fontFamily: "'Syne', sans-serif" }}>{value}</div>
          {subtitle && (
            <p className="text-sm text-slate-400 mt-1">{subtitle}</p>
          )}
        </CardContent>
      </Card>
    </GlareHover>
  )
}

export default StatsCard
