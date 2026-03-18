'use client'

import React from 'react'
import { Button } from '@/components/ui/button'
import { useLogDose } from '@/hooks/useMedicines'
import type { DoseLogItem } from '@/types/medicine.types'

interface DoseScheduleProps {
  doses: DoseLogItem[]
  isLoading: boolean
}

function formatTime(isoString: string) {
  return new Date(isoString).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

export function DoseSchedule({ doses, isLoading }: DoseScheduleProps) {
  const { mutate: logDose, isPending } = useLogDose()

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-14 bg-[#0d1420] animate-pulse rounded-lg" />
        ))}
      </div>
    )
  }

  if (doses.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-4 text-center">
        No doses scheduled for today. Add a medicine to get started.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      {doses.map((dose) => (
        <div
          key={dose.id}
          className={`flex items-center justify-between px-4 py-3 rounded-lg border ${
            dose.status === 'TAKEN'
              ? 'bg-[#0d1420] border-green-800/40 opacity-70'
              : dose.status === 'SKIPPED'
              ? 'bg-[#0d1420] border-[#1e2d40] opacity-50'
              : 'bg-[#111827] border-[#1e2d40]'
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="text-sm font-mono text-muted-foreground w-16 flex-shrink-0">
              {formatTime(dose.scheduledAt)}
            </span>
            <div>
              <p
                className={`text-sm font-medium ${
                  dose.status === 'SKIPPED' ? 'line-through text-muted-foreground' : ''
                }`}
              >
                {dose.medicineName}
              </p>
              {dose.dosage && (
                <p className="text-xs text-muted-foreground">{dose.dosage}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {dose.status === 'TAKEN' && (
              <span className="text-xs text-green-400">
                ✓ Taken {dose.loggedAt ? `at ${formatTime(dose.loggedAt)}` : ''}
              </span>
            )}
            {dose.status === 'SKIPPED' && (
              <span className="text-xs text-muted-foreground">Skipped</span>
            )}
            {dose.status === 'PENDING' && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-xs border-green-700 text-green-400 hover:bg-green-900/20"
                  disabled={isPending}
                  onClick={() => logDose({ id: dose.id, status: 'TAKEN' })}
                >
                  Take
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-white"
                  disabled={isPending}
                  onClick={() => logDose({ id: dose.id, status: 'SKIPPED' })}
                >
                  Skip
                </Button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
