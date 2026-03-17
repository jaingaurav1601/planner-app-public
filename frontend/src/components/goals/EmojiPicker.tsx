'use client'
import React from 'react'

const HABIT_EMOJIS = ['🏋️', '🧘', '📖', '💧', '🏃', '🍎', '💊', '✍️', '🎯', '🎸', '🛏️', '🌅']

interface EmojiPickerProps {
  value: string | null
  onChange: (emoji: string) => void
}

export function EmojiPicker({ value, onChange }: EmojiPickerProps) {
  return (
    <div className="flex flex-wrap gap-2 mt-1">
      {HABIT_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          aria-label={`Select ${emoji} emoji`}
          aria-pressed={value === emoji}
          onClick={() => onChange(emoji)}
          className={`w-9 h-9 text-lg rounded-lg border transition-colors ${
            value === emoji
              ? 'border-violet-500 bg-violet-500/20'
              : 'border-[#2a2f3d] bg-[#1a1f2e] hover:border-violet-400'
          }`}
        >
          {emoji}
        </button>
      ))}
    </div>
  )
}
