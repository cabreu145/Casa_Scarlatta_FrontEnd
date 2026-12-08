import { useState, useCallback, useEffect, useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useConfiguracionStore, CONFIG_DEFAULTS } from '@/stores/configuracionStore'
import toast from 'react-hot-toast'
import styles from '../AdminPanel.module.css'
import ConfiguracionCorreoSection from './ConfiguracionCorreoSection'
import RolesPermissionsSection from '../components/rbac/RolesPermissionsSection'
import { hasAnyPermission, hasPermission } from '@/auth/permissions'
import {
  useUpdateSiteConfigurationMutation,
  useUploadSiteConfigurationMediaMutation,
} from '@/hooks/useApiQueries'
import { useEffectiveSiteConfiguration } from '@/hooks/useSiteConfiguration'
import SitioWebTab from '@/features/sitioWeb/SitioWebTab'
import { uploadCloudinaryMediaApi } from '@/services/cloudinaryUploadService'
import { getStudioConfigApi, STUDIO_DEFAULTS, updateStudioConfigApi } from '@/services/studioConfigApiService'
import MensajesWhatsAppTab from '@/features/recordatorios/MensajesWhatsAppTab'

// Organizada como Barberclub: todo lo que se ve en la página pública vive en «Sitio web» (con sub-pestañas);
// las reglas del estudio, los mensajes, el correo y los permisos van aparte.
const TABS = [
  { id: 'sitio', label: 'Sitio web', detalle: 'Textos, fotos y videos de cada página pública' },
  { id: 'reservas', label: 'Reservas y cortesías', detalle: 'Cancelaciones, lista de espera, cortesías' },
  { id: 'mensajes', label: 'Mensajes', detalle: 'Plantillas de WhatsApp' },
  { id: 'correo', label: 'Correo', detalle: 'Envío de correos automáticos' },
  { id: 'roles', label: 'Roles y permisos', detalle: 'Qué puede hacer cada usuario' },
]


// ── Estilos compartidos ───────────────────────────────────────────────────────
const panel = {
  background:   'var(--neutral-card)',
  border:       '1px solid var(--neutral-border)',
  borderRadius: 12,
  padding:      '24px 28px',
  marginBottom: 16,
}
const label = {
  display:      'block',
  fontFamily:   'var(--font-body)',
  fontSize:     13,
  color:        'var(--text-secondary)',
  marginBottom: 6,
  fontWeight:   500,
}
const hint = {
  fontFamily: 'var(--font-body)',
  fontSize:   11,
  color:      'var(--text-muted)',
  marginTop:  4,
  lineHeight: 1.5,
}
const sectionTitle = {
  fontFamily:    'var(--font-heading)',
  fontSize:      15,
  color:         'var(--text-primary)',
  marginBottom:  20,
  paddingBottom: 12,
  borderBottom:  '1px solid var(--neutral-border)',
}
const grid2 = {
  display:             'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
  gap:                 20,
}

// ── Componentes pequeños ──────────────────────────────────────────────────────
function Field({ label: lbl, children, hint: h }) {
  return (
    <div>
      <label style={label}>{lbl}</label>
      {children}
      {h && <p style={hint}>{h}</p>}
    </div>
  )
}

function MediaPreview({ url, isVideo }) {
  if (!url) return null
  if (isVideo) {
    return (
      <>
        <video
          src={url}
          style={{ height: 80, borderRadius: 8, objectFit: 'cover', marginTop: 8, display: 'block', background: '#111' }}
          muted autoPlay loop playsInline
          onError={e => { e.target.style.display = 'none' }}
        />
        <p style={{ fontFamily: 'var(--font-body)', fontSize: 11, color: 'rgba(245,158,11,0.8)', marginTop: 4 }}>
          ⚠️ Video temporal — se perderá al recargar la página. Usa YouTube o el backend para persistencia.
        </p>
      </>
    )
  }
  return (
    <img
      src={url}
      alt="preview"
      style={{ height: 80, borderRadius: 8, objectFit: 'cover', marginTop: 8, display: 'block' }}
      onError={e => { e.target.style.display = 'none' }}
    />
  )
}

function BotonesGuardar({ guardando, onRestaurar, canEdit = true }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
      <button
        type="button"
        onClick={onRestaurar}
        disabled={guardando || !canEdit}
        style={{ padding: '9px 20px', borderRadius: 8, border: '1px solid var(--neutral-border)', background: 'transparent', color: 'var(--text-muted)', fontFamily: 'var(--font-body)', fontSize: 13, cursor: 'pointer' }}
      >
        ↩️ Restaurar defaults
      </button>
      <button
        type="submit"
        disabled={guardando || !canEdit}
        style={{ padding: '10px 28px', borderRadius: 8, border: 'none', background: '#7B1E22', color: '#fff', fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 600, cursor: guardando ? 'not-allowed' : 'pointer', opacity: guardando ? 0.7 : 1 }}
      >
        {guardando ? 'Guardando…' : canEdit ? 'Guardar cambios' : 'Sin permiso para editar'}
      </button>
    </div>
  )
}

// ── TAB 1: Contacto ───────────────────────────────────────────────────────────
function NumeroConUnidad({ id, value, onChange, min, max, unidad }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
      <input
        id={id}
        type="number" min={min} max={max}
        value={value}
        onChange={onChange}
        className={styles.formInput}
        style={{ width: 110, minHeight: 44 }}
      />
      <span style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-muted)' }}>{unidad}</span>
    </div>
  )
}

function TabReservas({ store, canEdit = true }) {
  const queryClient = useQueryClient()
  const configQuery = useQuery({ queryKey: ['studioConfig'], queryFn: getStudioConfigApi, staleTime: 60_000 })
  const [form, setForm] = useState(null)
  const valores = form ?? configQuery.data ?? null
  const guardarMutation = useMutation({
    mutationFn: updateStudioConfigApi,
    onSuccess: (data) => {
      queryClient.setQueryData(['studioConfig'], data)
      // La app de clientes lee estas reglas del almacenamiento local: se mantiene igual que el servidor.
      store.actualizar({ horasCancelacion: data.horasCancelacion, maxListaEspera: data.maxListaEspera })
      setForm(null)
    },
  })

  const cambiar = (campo) => (event) => setForm((actual) => ({ ...(actual ?? configQuery.data ?? STUDIO_DEFAULTS), [campo]: event.target.value }))

  async function guardar(cambios, mensaje) {
    try {
      await guardarMutation.mutateAsync(cambios)
      toast.success(mensaje)
      return true
    } catch (error) {
      toast.error(error?.message || 'No se pudo guardar la configuración. Intenta de nuevo.')
      return false
    }
  }

  async function handleGuardar(e) {
    e.preventDefault()
    const horas = Number(valores.horasCancelacion)
    const maxEspera = Number(valores.maxListaEspera)
    const cortesias = Number(valores.cortesiasCoachMes)
    if (!Number.isInteger(horas) || horas < 1 || horas > 72) {
      toast.error('El límite de cancelación debe ser un número entero entre 1 y 72 horas.')
      return
    }
    if (!Number.isInteger(maxEspera) || maxEspera < 0 || maxEspera > 50) {
      toast.error('La lista de espera debe ser un número entero entre 0 y 50.')
      return
    }
    if (!Number.isInteger(cortesias) || cortesias < 0 || cortesias > 100) {
      toast.error('Las cortesías por coach deben ser un número entero entre 0 y 100.')
      return
    }
    await guardar(
      { horasCancelacion: horas, maxListaEspera: maxEspera, cortesiasCoachMes: cortesias },
      'Reglas de reservas y cortesías guardadas',
    )
  }

  async function handleRestaurar() {
    if (!window.confirm('¿Regresar reservas y cortesías a los valores predeterminados?')) return
    await guardar({ ...STUDIO_DEFAULTS }, 'Valores predeterminados restaurados')
  }

  if (configQuery.isLoading) return <div style={panel}>Cargando reglas del estudio…</div>
  if (configQuery.isError || !valores) {
    return (
      <div style={{ ...panel, borderColor: 'rgba(245,158,11,0.45)' }}>
        <p style={{ fontFamily: 'var(--font-body)', fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>
          No se pudieron cargar las reglas del estudio. Revisa tu conexión e intenta de nuevo.
        </p>
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} style={{ minHeight: 44 }} onClick={() => configQuery.refetch()}>
          Reintentar
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={handleGuardar}>
      <div style={panel}>
        <div style={sectionTitle}>🗓️ Reservas y cancelaciones</div>
        <div style={grid2}>
          <div>
            <label style={label} htmlFor="cfg-horas-cancelacion">Límite para cancelar</label>
            <NumeroConUnidad id="cfg-horas-cancelacion" value={valores.horasCancelacion} onChange={cambiar('horasCancelacion')} min={1} max={72} unidad="horas antes de la clase" />
            <p style={hint}>Si faltan menos horas, el cliente ya no puede cancelar. Predeterminado: {STUDIO_DEFAULTS.horasCancelacion} h.</p>
          </div>
          <div>
            <label style={label} htmlFor="cfg-lista-espera">Lista de espera por clase</label>
            <NumeroConUnidad id="cfg-lista-espera" value={valores.maxListaEspera} onChange={cambiar('maxListaEspera')} min={0} max={50} unidad="personas (0 = sin límite)" />
            <p style={hint}>Cuando alguien cancela, el lugar pasa al primero de la lista y le llega un correo. Predeterminado: {STUDIO_DEFAULTS.maxListaEspera}.</p>
          </div>
        </div>
      </div>

      <div style={panel}>
        <div style={sectionTitle}>🎁 Cortesías de coaches</div>
        <div style={grid2}>
          <div>
            <label style={label} htmlFor="cfg-cortesias-coach">Cortesías que cada coach puede dar al mes</label>
            <NumeroConUnidad id="cfg-cortesias-coach" value={valores.cortesiasCoachMes} onChange={cambiar('cortesiasCoachMes')} min={0} max={100} unidad="por coach (0 = no pueden dar)" />
            <p style={hint}>
              El coach las da desde su perfil, solo en sus propias clases (por ejemplo, cuando no hay recepción).
              No cuentan para su pago y quedan en Actividad. Predeterminado: {STUDIO_DEFAULTS.cortesiasCoachMes}.
            </p>
          </div>
        </div>
      </div>
      <BotonesGuardar guardando={guardarMutation.isPending} onRestaurar={handleRestaurar} canEdit={canEdit} />
    </form>
  )
}

// ── TAB 5: Estudio ────────────────────────────────────────────────────────────
export default function ConfiguracionSection({ currentUser = null }) {
  const store = useConfiguracionStore()
  const siteConfiguration = useEffectiveSiteConfiguration()
  const updateSiteConfiguration = useUpdateSiteConfigurationMutation()
  const uploadSiteMedia = useUploadSiteConfigurationMediaMutation()
  const [tabActivo, setTabActivo] = useState('sitio')
  const canReadSettings = hasPermission(currentUser, 'settings.read') || !currentUser
  const canUpdateSettings = hasPermission(currentUser, 'settings.update') || !currentUser
  const canReadEmailConfig = hasAnyPermission(currentUser, ['email_config.read', 'email_outbox.read']) || !currentUser
  const canReadRoles = hasPermission(currentUser, 'roles.read') || !currentUser
  const visibleTabs = useMemo(() => TABS.filter((tab) => {
    if (tab.id === 'correo') return canReadEmailConfig
    if (tab.id === 'roles') return canReadRoles
    return canReadSettings
  }), [canReadEmailConfig, canReadRoles, canReadSettings])

  useEffect(() => {
    if (visibleTabs.some((tab) => tab.id === tabActivo)) return
    setTabActivo(visibleTabs[0]?.id ?? '')
  }, [tabActivo, visibleTabs])

  const actualizarSite = useCallback(async (changes) => {
    if (!canUpdateSettings) {
      const error = new Error('No tienes permisos para modificar la configuración.')
      error.code = 'FORBIDDEN'
      throw error
    }
    if (siteConfiguration.apiMode) {
      return updateSiteConfiguration.mutateAsync(changes)
    }
    store.actualizar(changes)
    return changes
  }, [canUpdateSettings, siteConfiguration.apiMode, store, updateSiteConfiguration])

  const uploadMedia = useCallback(
    async ({ field, file }) => {
      if (!file) return null
      if (siteConfiguration.apiMode) {
        try {
          return await uploadCloudinaryMediaApi({
            file,
            folder: 'site',
            resourceType: String(file.type ?? '').startsWith('video/') ? 'video' : 'image',
            context: 'site_configuration',
            publicIdPrefix: field,
          })
        } catch (error) {
          if (String(file.type ?? '').startsWith('video/')) {
            const legacyError = new Error('El video local aún no está soportado.')
            legacyError.code = 'SITE_VIDEO_UPLOAD_NOT_SUPPORTED'
            throw legacyError
          }
          return uploadSiteMedia.mutateAsync({ field, file })
        }
      }
      return uploadSiteMedia.mutateAsync({ field, file })
    },
    [siteConfiguration.apiMode, uploadSiteMedia]
  )

  const siteTabActive = tabActivo === 'sitio'

  const tabStyle = (activo) => ({
    minHeight:    44,
    padding:      '8px 16px',
    borderRadius: 10,
    border:       activo ? '1px solid #7B1E22' : '1px solid var(--neutral-border)',
    background:   activo ? '#7B1E22' : 'transparent',
    color:        activo ? '#fff' : 'var(--text-secondary)',
    fontFamily:   'var(--font-body)',
    fontSize:     14,
    fontWeight:   600,
    cursor:       'pointer',
    textAlign:    'left',
    transition:   'all 0.15s',
  })
  const tabActual = visibleTabs.find((t) => t.id === tabActivo)

  return (
    <div>
      {/* Pestañas principales */}
      <div role="tablist" aria-label="Configuración" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        {visibleTabs.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tabActivo === t.id} style={tabStyle(tabActivo === t.id)} onClick={() => setTabActivo(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tabActual?.detalle && (
        <p style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-muted)', margin: '0 0 20px' }}>{tabActual.detalle}</p>
      )}

      {/* Contenido */}
      {siteTabActive && siteConfiguration.apiMode && siteConfiguration.isLoading && (
        <div style={panel}>Cargando configuración del sitio…</div>
      )}
      {siteTabActive && siteConfiguration.apiMode && siteConfiguration.isError && (
        <div style={{ ...panel, borderColor: 'rgba(245,158,11,0.45)', color: 'var(--text-secondary)' }}>
          No se pudo cargar la configuración del sitio desde el servidor. Se muestra una copia local; al guardar se vuelve a intentar.
        </div>
      )}
      {(!siteTabActive || !siteConfiguration.apiMode || !siteConfiguration.isLoading) && (
        <>
          {tabActivo === 'sitio' && (
            <SitioWebTab
              sitio={siteConfiguration}
              actualizar={actualizarSite}
              subirArchivo={uploadMedia}
              canEdit={canUpdateSettings}
            />
          )}
        </>
      )}
      {tabActivo === 'reservas' && <TabReservas store={store} canEdit={canUpdateSettings} />}
      {tabActivo === 'mensajes' && <MensajesWhatsAppTab />}
      {tabActivo === 'correo'   && <ConfiguracionCorreoSection />}
      {tabActivo === 'roles'    && <RolesPermissionsSection currentUser={currentUser} />}
    </div>
  )
}
