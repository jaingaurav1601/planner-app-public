'use client'

import React from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Pencil, Trash2 } from 'lucide-react'
import { useDeleteMedicine } from '@/hooks/useMedicines'
import type { Medicine } from '@/types/medicine.types'

interface MedicineCardProps {
  medicine: Medicine
  onEdit: (medicine: Medicine) => void
}

function formatTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number)
  const date = new Date()
  date.setHours(h, m)
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
}

export function MedicineCard({ medicine, onEdit }: MedicineCardProps) {
  const { mutate: deleteMedicine, isPending } = useDeleteMedicine()

  return (
    <Card className="bg-[#111827] border border-[#1e2d40]">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{medicine.name}</p>
            {medicine.dosage && (
              <p className="text-xs text-muted-foreground">{medicine.dosage}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              {medicine.times.map(formatTime).join(', ')}
            </p>
          </div>
          <div className="flex gap-1 flex-shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-white"
              onClick={() => onEdit(medicine)}
            >
              <Pencil size={13} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-destructive"
              disabled={isPending}
              onClick={() => deleteMedicine(medicine.id)}
            >
              <Trash2 size={13} />
            </Button>
          </div>
        </div>
        {!medicine.active && (
          <span className="mt-2 inline-block text-xs bg-[#1e2d40] text-muted-foreground px-2 py-0.5 rounded-full">
            Inactive
          </span>
        )}
      </CardContent>
    </Card>
  )
}
