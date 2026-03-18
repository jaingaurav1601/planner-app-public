import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { DoseSchedule } from '../DoseSchedule'
import type { DoseLogItem } from '@/types/medicine.types'

const mockMutate = jest.fn()
jest.mock('@/hooks/useMedicines', () => ({
  useLogDose: jest.fn(() => ({ mutate: mockMutate, isPending: false })),
}))

const pendingDose: DoseLogItem = {
  id: 'dose-1',
  medicineId: 'med-1',
  medicineName: 'Metformin',
  dosage: '500mg',
  scheduledAt: new Date().toISOString(),
  status: 'PENDING',
  loggedAt: null,
}

const takenDose: DoseLogItem = {
  ...pendingDose,
  id: 'dose-2',
  status: 'TAKEN',
  loggedAt: new Date().toISOString(),
}

const skippedDose: DoseLogItem = {
  ...pendingDose,
  id: 'dose-3',
  status: 'SKIPPED',
  loggedAt: new Date().toISOString(),
}

describe('DoseSchedule', () => {
  it('shows empty state when no doses', () => {
    render(<DoseSchedule doses={[]} isLoading={false} />)
    expect(screen.getByText(/no doses scheduled/i)).toBeInTheDocument()
  })

  it('shows Take and Skip buttons for PENDING dose', () => {
    render(<DoseSchedule doses={[pendingDose]} isLoading={false} />)
    expect(screen.getByRole('button', { name: /take/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /skip/i })).toBeInTheDocument()
  })

  it('shows Taken status for TAKEN dose — no action buttons', () => {
    render(<DoseSchedule doses={[takenDose]} isLoading={false} />)
    expect(screen.getByText(/✓ taken/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /take/i })).not.toBeInTheDocument()
  })

  it('shows Skipped status for SKIPPED dose', () => {
    render(<DoseSchedule doses={[skippedDose]} isLoading={false} />)
    expect(screen.getByText(/skipped/i)).toBeInTheDocument()
  })

  it('shows medicine name and dosage', () => {
    render(<DoseSchedule doses={[pendingDose]} isLoading={false} />)
    expect(screen.getByText('Metformin')).toBeInTheDocument()
    expect(screen.getByText('500mg')).toBeInTheDocument()
  })

  it('calls logDose with TAKEN when Take is clicked', () => {
    mockMutate.mockClear()
    render(<DoseSchedule doses={[pendingDose]} isLoading={false} />)
    fireEvent.click(screen.getByRole('button', { name: /take/i }))
    expect(mockMutate).toHaveBeenCalledWith({ id: 'dose-1', status: 'TAKEN' })
  })

  it('renders loading skeletons when isLoading', () => {
    const { container } = render(<DoseSchedule doses={[]} isLoading={true} />)
    const skeletons = container.querySelectorAll('.animate-pulse')
    expect(skeletons.length).toBeGreaterThan(0)
  })
})
