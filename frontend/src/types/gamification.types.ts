export type XPTrack = 'FITNESS' | 'PRODUCTIVITY'
export type XPReason = 'HABIT_COMPLETE' | 'STREAK_MILESTONE' | 'PERFECT_DAY' | 'WEEKLY_GOAL'

export interface XPLog {
  id: string
  track: XPTrack
  amount: number
  reason: XPReason
  metadata?: Record<string, unknown>
  createdAt: string
}

export interface TrackLevel {
  totalXP: number
  level: number
  class: string
  current: number // XP threshold for current level
  next: number    // XP threshold for next level (null if max level)
}

export interface AchievementRecord {
  id: string
  key: string
  name: string
  description: string
  icon: string
  track: string // 'FITNESS' | 'PRODUCTIVITY' | 'ANY'
  earned: boolean
  earnedAt: string | null
}

export interface GamificationProfile {
  levels: {
    fitness: TrackLevel
    productivity: TrackLevel
  }
  dominantClass: string
  dominantLevel: number
  totalXP: number
  achievements: AchievementRecord[]
  recentXP: XPLog[]
}

export interface WeeklyComparison {
  thisWeek: { xp: number; perfectDays: number }
  lastWeek: { xp: number; perfectDays: number }
  currentStreak: number
  xpDeltaPct: number | null
  perfectDayDelta: number
}

export interface XPResult {
  track: 'FITNESS' | 'PRODUCTIVITY'
  amountEarned: number
  newXP: number
  leveledUp: boolean
  newLevel: number
  newClassName: string
  newAchievements: { key: string; name: string }[]
}
