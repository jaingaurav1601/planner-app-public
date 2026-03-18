'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { useMedicines, useTodayDoses } from '@/hooks/useMedicines'
import { DoseSchedule } from '@/components/medicines/DoseSchedule'
import { MedicineCard } from '@/components/medicines/MedicineCard'
import { MedicineForm } from '@/components/medicines/MedicineForm'
import type { Medicine } from '@/types/medicine.types'
// @ts-ignore
import ShinyText from '@/components/reactbits/ShinyText'
// @ts-ignore
import FadeContent from '@/components/reactbits/FadeContent'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const FadeContentAny = FadeContent as any

export default function MedicinesPage() {
  const [formOpen, setFormOpen] = useState(false)
  const [editingMedicine, setEditingMedicine] = useState<Medicine | undefined>()

  const { data: medicinesData, isLoading: medicinesLoading } = useMedicines()
  const { data: dosesData, isLoading: dosesLoading } = useTodayDoses()

  const medicines = medicinesData?.medicines ?? []
  const doses = dosesData?.doses ?? []

  function handleEdit(medicine: Medicine) {
    setEditingMedicine(medicine)
    setFormOpen(true)
  }

  function handleAdd() {
    setEditingMedicine(undefined)
    setFormOpen(true)
  }

  return (
    <FadeContentAny className="p-4 md:p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">
          <ShinyText>Medicines</ShinyText>
        </h1>
        <Button onClick={handleAdd}>+ Add Medicine</Button>
      </div>

      <section className="mb-8">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          Today&apos;s Schedule
        </h2>
        <DoseSchedule doses={doses} isLoading={dosesLoading} />
      </section>

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          My Medicines
        </h2>
        {medicinesLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-[#0d1420] animate-pulse rounded-lg" />
            ))}
          </div>
        ) : medicines.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No medicines added yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {medicines.map((medicine) => (
              <MedicineCard key={medicine.id} medicine={medicine} onEdit={handleEdit} />
            ))}
          </div>
        )}
      </section>

      <MedicineForm
        open={formOpen}
        onOpenChange={setFormOpen}
        medicine={editingMedicine}
      />
    </FadeContentAny>
  )
}
