import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import MenuPerfil from './MenuPerfil'

describe('MenuPerfil', () => {
  it('abre el menú con Ir al inicio y Cerrar sesión', async () => {
    const user = userEvent.setup()
    const onInicio = vi.fn()
    const onCerrarSesion = vi.fn()
    render(<MenuPerfil nombre="Mafer" detalle="Coach" correo="mafer@demo.local" onInicio={onInicio} onCerrarSesion={onCerrarSesion} />)

    await user.click(screen.getByRole('button', { name: 'Menú de Mafer' }))
    expect(screen.getByText('mafer@demo.local')).toBeInTheDocument()
    await user.click(screen.getByRole('menuitem', { name: 'Ir al inicio' }))
    expect(onInicio).toHaveBeenCalled()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Menú de Mafer' }))
    await user.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }))
    expect(onCerrarSesion).toHaveBeenCalled()
  })

  it('se cierra con Escape', async () => {
    const user = userEvent.setup()
    render(<MenuPerfil nombre="Ana" onInicio={vi.fn()} onCerrarSesion={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Menú de Ana' }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})
