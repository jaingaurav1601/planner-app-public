'use client'
import React from 'react'

const CLASS_EMOJI: Record<string, string> = {
  Peasant: '🌱', Squire: '🛡️', Knight: '⚔️', Warrior: '💪',
  Champion: '🏆', Hero: '🌟', Titan: '🌋', God: '👑',
}

interface ProfileHeroProps {
  name: string
  dominantClass: string
  dominantLevel: number
  totalXP: number
  memberSince: string
}

export function ProfileHero({ name, dominantClass, dominantLevel, totalXP, memberSince }: ProfileHeroProps) {
  const emoji = CLASS_EMOJI[dominantClass] ?? '⚔️'
  const since = new Date(memberSince).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  return (
    <div className="flex items-center gap-5 mb-7">
      <div className="relative">
        <div className="w-[72px] h-[72px] rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-3xl">
          {emoji}
        </div>
        <div className="absolute -bottom-1 -right-1 bg-amber-500 text-black text-[10px] font-bold rounded-lg px-1.5 py-0.5">
          {dominantClass.toUpperCase()}
        </div>
      </div>
      <div>
        <div className="text-xl font-bold">{name}</div>
        <div className="text-indigo-400 text-sm font-semibold mt-0.5">{dominantClass} · Level {dominantLevel}</div>
        <div className="text-muted-foreground text-xs mt-0.5">Member since {since}</div>
      </div>
      <div className="ml-auto text-right">
        <div className="text-2xl font-extrabold text-amber-400">{totalXP.toLocaleString()}</div>
        <div className="text-xs text-muted-foreground">Total XP</div>
      </div>
    </div>
  )
}
