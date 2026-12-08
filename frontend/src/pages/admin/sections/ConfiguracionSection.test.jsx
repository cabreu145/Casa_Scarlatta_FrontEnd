import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  upload: vi.fn(),
  storeUpdate: vi.fn(),
  toast: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

const backendConfig = vi.hoisted(() => ({
  carouselHero: [{ tipo: 'imagen', url: '/media/site/hero.webp' }],
  carouselNosotros: ['/media/site/team.webp'],
  imagenBannerClases: '/media/site/classes.webp',
  imagenStryde: '/media/site/stryde-old.webp',
  imagenSlow: '/media/site/slow.webp',
  imagenCoachesBanner: '/media/site/coaches.webp',
  telefono: '+52 999 100 2000',
  instagramHandle: '@backend',
  instagram: 'https://instagram.com/backend',
  whatsapp: '529991002000',
  direccion: 'Mérida, Yucatán',
  nosotrosTexto1: 'Texto backend',
  nosotrosTexto2: 'Subtítulo backend',
  nombreEstudio: 'Casa Backend',
  ciudad: 'Mérida',
}))

vi.mock('@/stores/configuracionStore', () => ({
  CONFIG_DEFAULTS: backendConfig,
  useConfiguracionStore: () => ({
    config: backendConfig,
    get: (key) => backendConfig[key],
    actualizar: mocks.storeUpdate,
  }),
}))

vi.mock('@/hooks/useSiteConfiguration', () => ({
  useEffectiveSiteConfiguration: () => ({
    apiMode: true,
    config: backendConfig,
    get: (key) => backendConfig[key],
    isLoading: false,
    isError: false,
    source: 'api',
  }),
}))

vi.mock('@/hooks/useApiQueries', () => ({
  useUpdateSiteConfigurationMutation: () => ({
    mutateAsync: mocks.update,
  }),
  useUploadSiteConfigurationMediaMutation: () => ({
    mutateAsync: mocks.upload,
  }),
}))

vi.mock('react-hot-toast', () => {
  const toast = (...args) => mocks.toast(...args)
  toast.success = (...args) => mocks.toastSuccess(...args)
  toast.error = (...args) => mocks.toastError(...args)
  return { default: toast }
})

vi.mock('./ConfiguracionCorreoSection', () => ({
  default: () => <div>Correo mock</div>,
}))

vi.mock('../components/rbac/RolesPermissionsSection', () => ({
  default: () => <div>RBAC mock</div>,
}))

describe('ConfiguracionSection', () => {
  beforeEach(() => {
    mocks.update.mockReset().mockResolvedValue(backendConfig)
    mocks.upload.mockReset().mockResolvedValue({
      url: 'http://127.0.0.1:8000/media/site/stryde-new.webp',
    })
    mocks.storeUpdate.mockReset()
    mocks.toast.mockReset()
    mocks.toastSuccess.mockReset()
    mocks.toastError.mockReset()
  })

  it('usuario sin roles.read no ve pestaña roles y permisos', async () => {
    const { default: ConfiguracionSection } = await import('./ConfiguracionSection')
    render(<ConfiguracionSection currentUser={{ permissions: ['settings.read'] }} />)

    expect(screen.queryByRole('tab', { name: 'Roles y permisos' })).not.toBeInTheDocument()
  })

  it('usuario con roles.read sí ve pestaña roles y permisos', async () => {
    const { default: ConfiguracionSection } = await import('./ConfiguracionSection')
    render(<ConfiguracionSection currentUser={{ permissions: ['settings.read', 'roles.read'] }} />)

    expect(screen.getByRole('tab', { name: 'Roles y permisos' })).toBeInTheDocument()
  })

  it('muestra solo 5 pestañas y Sitio web dividido por página', async () => {
    const { default: ConfiguracionSection } = await import('./ConfiguracionSection')
    render(<ConfiguracionSection currentUser={{ permissions: ['settings.read', 'settings.update', 'roles.read', 'email_config.read'] }} />)

    const principales = screen.getByRole('tablist', { name: 'Configuración' })
    expect(within(principales).getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Sitio web', 'Reservas y cortesías', 'Mensajes', 'Correo', 'Roles y permisos',
    ])
    const paginas = screen.getByRole('tablist', { name: 'Páginas del sitio' })
    expect(within(paginas).getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Inicio', 'Stryde X', 'Slow', 'Yoga', 'Nosotros', 'Contacto',
    ])
  })

  it('carga contacto backend y guarda campos mediante PUT mutation', async () => {
    const user = userEvent.setup()
    const { default: ConfiguracionSection } = await import('./ConfiguracionSection')
    render(<ConfiguracionSection currentUser={{ permissions: ['settings.read', 'settings.update'] }} />)

    await user.click(screen.getByRole('tab', { name: 'Contacto' }))
    const phone = screen.getByDisplayValue('+52 999 100 2000')
    await user.clear(phone)
    await user.type(phone, '+52 999 300 4000')
    await user.click(screen.getByRole('button', { name: 'Guardar Contacto' }))

    await waitFor(() => {
      expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
        telefono: '+52 999 300 4000',
        instagram: 'https://instagram.com/backend',
        whatsapp: '529991002000',
        direccion: 'Mérida, Yucatán',
        nombreEstudio: 'Casa Backend',
      }))
    })
    expect(mocks.storeUpdate).not.toHaveBeenCalled()
  })

  it('guarda textos de Inicio dentro de pages.inicio', async () => {
    const user = userEvent.setup()
    const { default: ConfiguracionSection } = await import('./ConfiguracionSection')
    render(<ConfiguracionSection currentUser={{ permissions: ['settings.read', 'settings.update'] }} />)

    const lema = screen.getByLabelText('Frase debajo del nombre')
    expect(lema).toHaveValue('Wellness Center')
    await user.clear(lema)
    await user.type(lema, 'Movimiento y bienestar')
    await user.click(screen.getByRole('button', { name: 'Guardar Inicio' }))

    await waitFor(() => {
      expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
        carouselHero: backendConfig.carouselHero,
        pages: { inicio: expect.objectContaining({ hero: expect.objectContaining({ lema: 'Movimiento y bienestar' }) }) },
      }))
    })
  })

  it('el banner de Inicio permite subir video', async () => {
    const user = userEvent.setup()
    const { default: ConfiguracionSection } = await import('./ConfiguracionSection')
    render(<ConfiguracionSection currentUser={{ permissions: ['settings.read', 'settings.update'] }} />)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Tipo del elemento 1 del banner' }), 'videolocal')
    expect(screen.getByRole('button', { name: 'Subir archivo para el elemento 1 del banner' })).toBeInTheDocument()
  })

  it('muestra error amigable cuando backend rechaza WhatsApp', async () => {
    const user = userEvent.setup()
    mocks.update.mockRejectedValueOnce({ code: 'SITE_CONFIG_INVALID_WHATSAPP' })
    const { default: ConfiguracionSection } = await import('./ConfiguracionSection')
    render(<ConfiguracionSection currentUser={{ permissions: ['settings.read', 'settings.update'] }} />)

    await user.click(screen.getByRole('tab', { name: 'Contacto' }))
    const whatsapp = screen.getByDisplayValue('529991002000')
    await user.type(whatsapp, '1')
    await user.click(screen.getByRole('button', { name: 'Guardar Contacto' }))

    await waitFor(() => {
      expect(mocks.toastError).toHaveBeenCalledWith('El número de WhatsApp debe llevar solo números (con lada del país).')
    })
  })
})
