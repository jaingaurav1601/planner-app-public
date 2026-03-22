'use client'

import React, { useEffect, useState } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plus, X } from 'lucide-react'
import { useCreateMedicine, useUpdateMedicine } from '@/hooks/useMedicines'
import type { Medicine } from '@/types/medicine.types'
import { isAxiosError } from 'axios'

interface MedicineFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  medicine?: Medicine
}

export function MedicineForm({ open, onOpenChange, medicine }: MedicineFormProps) {
  const [name, setName] = useState('')
  const [dosage, setDosage] = useState('')
  const [times, setTimes] = useState<string[]>(['08:00'])
  const [error, setError] = useState<string | null>(null)

  const { mutate: createMedicine, isPending: isCreating } = useCreateMedicine()
  const { mutate: updateMedicine, isPending: isUpdating } = useUpdateMedicine()
  const isPending = isCreating || isUpdating

  useEffect(() => {
    setError(null)
    if (medicine) {
      setName(medicine.name)
      setDosage(medicine.dosage ?? '')
      setTimes(medicine.times.length > 0 ? medicine.times : ['08:00'])
    } else {
      setName('')
      setDosage('')
      setTimes(['08:00'])
    }
  }, [medicine, open])

  function addTime() {
    if (times.length < 4) setTimes([...times, '08:00'])
  }

  function removeTime(index: number) {
    setTimes(times.filter((_, i) => i !== index))
  }

  function updateTime(index: number, value: string) {
    setTimes(times.map((t, i) => (i === index ? value : t)))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const payload = {
      name: name.trim(),
      dosage: dosage.trim() || undefined,
      times,
    }
    const onError = (err: unknown) => {
      const message = isAxiosError(err)
        ? err.response?.data?.message ?? 'Something went wrong. Please try again.'
        : 'An unexpected error occurred.'
      setError(message)
    }
    if (medicine) {
      updateMedicine(
        { id: medicine.id, data: payload },
        { onSuccess: () => onOpenChange(false), onError }
      )
    } else {
      createMedicine(payload, { onSuccess: () => onOpenChange(false), onError })
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="bg-[#0d1117] border-[#1e2d40] text-white">
        <SheetHeader>
          <SheetTitle className="text-white">
            {medicine ? 'Edit Medicine' : 'Add Medicine'}
          </SheetTitle>
        </SheetHeader>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="med-name">Name</Label>
            <Input
              id="med-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Metformin"
              required
              className="bg-[#111827] border-[#1e2d40]"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="med-dosage">Dosage (optional)</Label>
            <Input
              id="med-dosage"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
              placeholder="e.g. 500mg"
              className="bg-[#111827] border-[#1e2d40]"
            />
          </div>
          <div className="space-y-2">
            <Label>Times (up to 4)</Label>
            <div className="space-y-2">
              {times.map((time, index) => (
                <div key={index} className="flex gap-2 items-center">
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => updateTime(index, e.target.value)}
                    required
                    className="flex-1 rounded-md border border-[#1e2d40] bg-[#111827] px-3 py-2 text-sm text-white"
                  />
                  {times.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => removeTime(index)}
                    >
                      <X size={14} />
                    </Button>
                  )}
                </div>
              ))}
            </div>
            {times.length < 4 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground hover:text-white mt-1"
                onClick={addTime}
              >
                <Plus size={13} className="mr-1" />
                Add time
              </Button>
            )}
          </div>
          {error && (
            <p className="text-sm text-red-400 text-center">{error}</p>
          )}
          <div className="pt-2">
            <Button
              type="submit"
              className="w-full bg-indigo-600 hover:bg-indigo-700"
              disabled={isPending || !name.trim()}
            >
              {medicine ? 'Save changes' : 'Add Medicine'}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}
