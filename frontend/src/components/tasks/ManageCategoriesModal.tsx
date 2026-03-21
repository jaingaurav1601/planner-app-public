'use client'

import React, { useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useCategories, useCreateCategory, useDeleteCategory } from '@/hooks/useCategories'
import { toast } from 'sonner'

const COLOR_PALETTE = [
  '#6366f1', '#10b981', '#f59e0b', '#ef4444',
  '#3b82f6', '#8b5cf6', '#ec4899', '#64748b',
]

interface ManageCategoriesModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ManageCategoriesModal({ open, onOpenChange }: ManageCategoriesModalProps) {
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLOR_PALETTE[0])
  const [error, setError] = useState('')

  const { data: categories = [] } = useCategories()
  const createCategory = useCreateCategory()
  const deleteCategory = useDeleteCategory()

  const handleCreate = async () => {
    const trimmed = name.trim()
    if (!trimmed) return
    setError('')
    try {
      await createCategory.mutateAsync({ name: trimmed, color })
      setName('')
      setColor(COLOR_PALETTE[0])
      toast.success(`Category "${trimmed}" created`)
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message
      setError(msg ?? 'Failed to create category')
    }
  }

  const handleDelete = async (id: string, categoryName: string) => {
    await deleteCategory.mutateAsync(id)
    toast.success(`Category "${categoryName}" deleted`)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Manage Categories</DialogTitle>
        </DialogHeader>

        {/* Create row */}
        <div className="flex gap-2 mt-2">
          <Input
            placeholder="Category name"
            value={name}
            onChange={(e) => { setName(e.target.value); setError('') }}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            maxLength={50}
            className="flex-1"
          />
          <div className="flex gap-1 items-center">
            {COLOR_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className="w-5 h-5 rounded-full border-2 transition-all"
                style={{
                  backgroundColor: c,
                  borderColor: color === c ? 'white' : 'transparent',
                }}
              />
            ))}
          </div>
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={!name.trim() || createCategory.isPending}
          >
            Add
          </Button>
        </div>
        {error && <p className="text-xs text-destructive mt-1">{error}</p>}

        {/* Category list */}
        <div className="mt-3 space-y-2 max-h-60 overflow-y-auto">
          {categories.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">No categories yet</p>
          )}
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                <span className="text-sm">{cat.name}</span>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(cat.id, cat.name)}
                className="text-destructive hover:text-destructive/80 text-sm px-1"
                disabled={deleteCategory.isPending}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
