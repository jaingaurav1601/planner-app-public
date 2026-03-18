import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { MedicineCard } from '../MedicineCard'
import type { Medicine } from '@/types/medicine.types'

jest.mock('@/hooks/useMedicines', () => ({
  useDeleteMedicine: () => ({ mutate: jest.fn(), isPending: false }),
}))

const medicine: Medicine = {
  id: 'med-1',
  name: 'Metformin',
  dosage: '500mg',
  times: ['08:00', '20:00'],
  active: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

describe('MedicineCard', () => {
  it('renders medicine name and dosage', () => {
    render(<MedicineCard medicine={medicine} onEdit={jest.fn()} />)
    expect(screen.getByText('Metformin')).toBeInTheDocument()
    expect(screen.getByText('500mg')).toBeInTheDocument()
  })

  it('renders formatted times', () => {
    render(<MedicineCard medicine={medicine} onEdit={jest.fn()} />)
    expect(screen.getByText(/8:00 AM/)).toBeInTheDocument()
  })

  it('calls onEdit when edit button clicked', () => {
    const onEdit = jest.fn()
    render(<MedicineCard medicine={medicine} onEdit={onEdit} />)
    const buttons = screen.getAllByRole('button')
    fireEvent.click(buttons[0])
    expect(onEdit).toHaveBeenCalledWith(medicine)
  })

  it('shows Inactive badge for inactive medicine', () => {
    render(<MedicineCard medicine={{ ...medicine, active: false }} onEdit={jest.fn()} />)
    expect(screen.getByText('Inactive')).toBeInTheDocument()
  })
})
