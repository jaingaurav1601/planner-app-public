'use client'
import React from 'react'

const CLASS_EMOJI: Record<string, string> = {
  Peasant: '🌱', Squire: '🛡️', Knight: '⚔️', Warrior: '💪',
  Champion: '🏆', Hero: '🌟', Titan: '🌋', God: '👑',
}

interface LevelBadgeProps {
  className?: string
  level: number
  classTitle: string
  size?: 'sm' | 'md'
}

export function LevelBadge({ level, classTitle, size = 'md', className = '' }: LevelBadgeProps) {
  const emoji = CLASS_EMOJI[classTitle] ?? '⚔️'
  const textSize = size === 'sm' ? 'text-xs' : 'text-sm'
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${textSize} ${className}`}>
      <span>{emoji}</span>
      <span>Level {level}</span>
      <span className="text-muted-foreground">·</span>
      <span>{classTitle}</span>
    </span>
  )
}
