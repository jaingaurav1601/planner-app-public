'use client'

import React, { useState } from 'react'
import { useCategories } from '@/hooks/useCategories'
import { ManageCategoriesModal } from './ManageCategoriesModal'

interface CategoryFilterBarProps {
  activeCategoryId: string | null
  onCategoryChange: (id: string | null) => void
}

export function CategoryFilterBar({ activeCategoryId, onCategoryChange }: CategoryFilterBarProps) {
  const { data: categories = [] } = useCategories()
  const [manageOpen, setManageOpen] = useState(false)

  return (
    <>
      <div className="flex items-center gap-2 flex-wrap mb-4">
        {/* All chip */}
        <button
          type="button"
          onClick={() => onCategoryChange(null)}
          className="rounded-full px-3 py-1 text-xs font-medium transition-all border"
          style={
            activeCategoryId === null
              ? { backgroundColor: '#6366f1', color: 'white', borderColor: '#6366f1' }
              : { backgroundColor: 'transparent', color: '#94a3b8', borderColor: '#334155' }
          }
        >
          All
        </button>

        {/* Category chips */}
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => onCategoryChange(activeCategoryId === cat.id ? null : cat.id)}
            className="rounded-full px-3 py-1 text-xs font-medium transition-all border-2"
            style={{
              backgroundColor: cat.color,
              color: 'white',
              borderColor: activeCategoryId === cat.id ? 'white' : 'transparent',
            }}
          >
            {cat.name}
          </button>
        ))}

        {/* Manage button */}
        <button
          type="button"
          onClick={() => setManageOpen(true)}
          className="ml-auto rounded-md px-3 py-1 text-xs border border-border text-muted-foreground hover:text-foreground transition-colors"
        >
          ⚙️ Manage
        </button>
      </div>

      <ManageCategoriesModal open={manageOpen} onOpenChange={setManageOpen} />
    </>
  )
}
