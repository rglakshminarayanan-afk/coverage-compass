import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from './App.jsx'

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

describe('App', () => {
  it('shows the cover gap for the example figures', () => {
    renderAt('/')
    expect(screen.getByTestId('gap')).toHaveTextContent('$1,230,000')
  })

  it('updates the gap as inputs change', () => {
    renderAt('/')
    fireEvent.change(screen.getByLabelText('Children'), { target: { value: '0' } })
    expect(screen.getByTestId('gap')).toHaveTextContent('$1,110,000')
  })

  it('routes client-side to the method page', () => {
    renderAt('/how-it-works')
    expect(screen.getByRole('heading', { name: 'How the estimate works' })).toBeInTheDocument()
  })

  it('shows a not-found page for unknown routes', () => {
    renderAt('/nowhere')
    expect(screen.getByRole('heading', { name: 'This page doesn’t exist' })).toBeInTheDocument()
  })
})
