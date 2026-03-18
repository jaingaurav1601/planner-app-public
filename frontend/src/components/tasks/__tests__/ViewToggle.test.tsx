import { render, screen, fireEvent } from '@testing-library/react'
import { ViewToggle } from '../ViewToggle'

describe('ViewToggle', () => {
  it('renders list and board buttons', () => {
    render(<ViewToggle view="list" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /list view/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /board view/i })).toBeInTheDocument()
  })

  it('marks list button as pressed when view is list', () => {
    render(<ViewToggle view="list" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /list view/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /board view/i })).toHaveAttribute('aria-pressed', 'false')
  })

  it('marks board button as pressed when view is board', () => {
    render(<ViewToggle view="board" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: /board view/i })).toHaveAttribute('aria-pressed', 'true')
  })

  it('calls onChange with board when board button is clicked', () => {
    const onChange = jest.fn()
    render(<ViewToggle view="list" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: /board view/i }))
    expect(onChange).toHaveBeenCalledWith('board')
  })

  it('calls onChange with list when list button is clicked', () => {
    const onChange = jest.fn()
    render(<ViewToggle view="board" onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: /list view/i }))
    expect(onChange).toHaveBeenCalledWith('list')
  })
})
