'use client'
import React from 'react'
import { ProfileHero } from '@/components/gamification/ProfileHero'
import { XPTrackCard } from '@/components/gamification/XPTrackCard'
import { WeeklyComparison } from '@/components/gamification/WeeklyComparison'
import { AchievementGrid } from '@/components/gamification/AchievementGrid'
import { useProfile } from '@/hooks/useGamification'
import { useAuthStore } from '@/store/authStore'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

export default function ProfilePage() {
  const { data: profile, isLoading, isError } = useProfile()
  const user = useAuthStore(s => s.user)

  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        {[1, 2, 3].map(i => <div key={i} className="h-24 bg-[#111827] rounded-xl animate-pulse" />)}
      </div>
    )
  }

  if (isError || !profile) {
    return <div className="p-6 text-destructive text-sm">Failed to load profile.</div>
  }

  return (
    <FadeContentAny className="p-4 md:p-6 space-y-6">
      <h1 className="text-2xl font-bold">
        <ShinyText>Profile</ShinyText>
      </h1>

      <ProfileHero
        name={user?.name ?? 'You'}
        dominantClass={profile.dominantClass}
        dominantLevel={profile.dominantLevel}
        totalXP={profile.totalXP}
        memberSince={user?.createdAt ?? new Date().toISOString()}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <XPTrackCard track="FITNESS" data={profile.levels.fitness} />
        <XPTrackCard track="PRODUCTIVITY" data={profile.levels.productivity} />
      </div>

      <WeeklyComparison />

      <AchievementGrid achievements={profile.achievements} />
    </FadeContentAny>
  )
}
