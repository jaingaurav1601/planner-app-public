import React from 'react'
import { render, screen } from '@testing-library/react'
import { CompletionRateChart } from '../CompletionRateChart'

jest.mock('recharts', () => {
  const React = require('react')
  return {
    ResponsiveContainer: ({ children }: any) => <div data-testid="chart">{children}</div>,
    LineChart: ({ children }: any) => <div>{children}</div>,
    BarChart: ({ children }: any) => <div>{children}</div>,
    Line: () => null,
    Bar: () => null,
    XAxis: () => null,
    YAxis: () => null,
    CartesianGrid: () => null,
    Tooltip: () => null,
    Legend: () => null,
  }
})

describe('CompletionRateChart', () => {
  it('renders chart container', () => {
    const data = [{ date: '2024-01-01', total: 5, completed: 3, rate: 0.6 }]
    render(<CompletionRateChart data={data} />)
    expect(screen.getByTestId('chart')).toBeInTheDocument()
  })

  it('renders empty state when no data', () => {
    render(<CompletionRateChart data={[]} />)
    expect(screen.getByText(/no data/i)).toBeInTheDocument()
  })
})
