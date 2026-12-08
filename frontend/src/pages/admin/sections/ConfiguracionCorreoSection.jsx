import { useState } from 'react'
import toast from 'react-hot-toast'
import { ChevronLeft, ChevronRight, Eye, EyeOff, RotateCw } from 'lucide-react'
import {
  useEmailConfigQuery,
  useEmailOutboxQuery,
  useRetryEmailOutboxMutation,
  useSendTestEmailMutation,
  useUpdateEmailConfigMutation,
} from '@/hooks/useApiQueries'
import styles from './ConfiguracionCorreo.module.css'

const useApiMode = import.meta.env.VITE_USE_API_AUTH === 'true'
const PAGE_SIZE = 10

// Botones de acceso rápido: llenan servidor, puerto y seguridad (igual que en Barberclub).
const PROVEEDORES_CORREO = [
  {
    id: 'casa',
    label: 'Casa Scarlatta',
    smtpHost: 'casascarlatta.mx',
    smtpPort: 465,
    seguridad: 'ssl',
    smtpUsername: 'contacto@casascarlatta.mx',
    fromAddress: 'contacto@casascarlatta.mx',
    fromName: 'Casa Scarlatta',
  },
  { id: 'smtp', label: 'SMTP genérico', smtpHost: '', smtpPort: 465, seguridad: 'ssl' },
  { id: 'gmail', label: 'Gmail', smtpHost: 'smtp.gmail.com', smtpPort: 465, seguridad: 'ssl' },
  { id: 'outlook', label: 'Outlook', smtpHost: 'smtp.office365.com', smtpPort: 587, seguridad: 'starttls' },
]

const SEGURIDAD_LABEL = { ssl: 'SSL/TLS', starttls: 'STARTTLS', none: 'Ninguna' }

const ESTADOS = [
  { id: 'all', label: 'Todos' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'sent', label: 'Enviados' },
  { id: 'failed', label: 'Fallidos' },
  { id: 'skipped', label: 'Sin enviar' },
]

const ESTADO_LABEL = { pending: 'Pendiente', sent: 'Enviado', failed: 'Fallido', skipped: 'Sin enviar' }

const TIPO_LABEL = {
  email_test: 'Prueba',
  user_welcome: 'Bienvenida',
  password_reset_request: 'Recuperar contraseña',
  admin_user_created: 'Cuenta creada',
  coach_created: 'Alta de coach',
  package_assigned_by_admin: 'Paquete asignado',
  credits_adjusted: 'Créditos ajustados',
  reservation_confirmed: 'Reserva confirmada',
  reservation_cancelled: 'Reserva cancelada',
  payment_approved: 'Pago aprobado',
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? '').trim())
}

function isPositivePort(value) {
  const port = Number(value)
  return Number.isInteger(port) && port > 0 && port <= 65535
}

function fechaHora(value) {
  if (!value) return '—'
  const date = new Date(String(value))
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
}

function seguridadDe(data) {
  if (data.smtpUseSsl) return 'ssl'
  if (data.smtpUseTls) return 'starttls'
  return 'none'
}

function formDesdeApi(data = {}) {
  return {
    emailEnabled: Boolean(data.emailEnabled),
    provider: data.provider || 'smtp',
    fromName: data.fromName ?? '',
    fromAddress: data.fromAddress ?? '',
    smtpHost: data.smtpHost ?? '',
    smtpPort: data.smtpPort ?? 465,
    smtpUsername: data.smtpUsername ?? '',
    seguridad: seguridadDe({ smtpUseSsl: data.smtpUseSsl ?? true, smtpUseTls: data.smtpUseTls ?? false }),
  }
}

// IMAP y POP3 no se usan: se reenvían tal cual para no borrarlos.
function construirPayload(form, data = {}, nuevaPassword = '') {
  return {
    emailEnabled: Boolean(form.emailEnabled),
    provider: form.provider || 'smtp',
    fromName: form.fromName.trim(),
    fromAddress: form.fromAddress.trim(),
    smtpHost: form.smtpHost.trim(),
    smtpPort: Number(form.smtpPort),
    smtpUsername: form.smtpUsername.trim(),
    smtpPassword: nuevaPassword.trim(),
    smtpUseSsl: form.seguridad === 'ssl',
    smtpUseTls: form.seguridad === 'starttls',
    imapHost: data.imapHost ?? '',
    imapPort: Number(data.imapPort ?? 993),
    imapUsername: data.imapUsername ?? '',
    imapPassword: '',
    imapUseSsl: data.imapUseSsl ?? true,
    pop3Host: data.pop3Host ?? '',
    pop3Port: Number(data.pop3Port ?? 995),
    pop3Username: data.pop3Username ?? '',
    pop3Password: '',
    pop3UseSsl: data.pop3UseSsl ?? true,
  }
}

function mensajeFalloSmtp(message = '') {
  const text = String(message)
  if (/timed out|timeout/i.test(text)) {
    return 'No se pudo conectar al servidor de correo. Revisa servidor, puerto, seguridad, usuario y contraseña.'
  }
  if (/auth|535|credentials|password/i.test(text)) {
    return 'El servidor rechazó el usuario o la contraseña. Revísalos (en Gmail usa una contraseña de aplicación).'
  }
  if (/getaddrinfo|name or service|nodename|resolve/i.test(text)) {
    return 'No se encontró el servidor de correo. Revisa que el «Host SMTP» esté bien escrito.'
  }
  return text ? 'No se pudo enviar el correo. Revisa la configuración e intenta de nuevo.' : 'No se pudo enviar el correo de prueba.'
}

function Bandeja() {
  const [estado, setEstado] = useState('all')
  const [pagina, setPagina] = useState(1)
  const outboxQuery = useEmailOutboxQuery({ page: pagina, pageSize: PAGE_SIZE, status: estado, enabled: true })
  const retryMutation = useRetryEmailOutboxMutation()
  const [reintentando, setReintentando] = useState(null)

  const filas = outboxQuery.data?.items ?? []
  const total = outboxQuery.data?.total ?? 0
  const totalPaginas = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const reintentar = async (fila) => {
    setReintentando(fila.id)
    try {
      await retryMutation.mutateAsync(fila.id)
      toast.success('El correo volvió a la cola de envío.')
    } catch {
      toast.error('No se pudo reintentar el correo. Intenta de nuevo en un momento.')
    } finally {
      setReintentando(null)
    }
  }

  return (
    <div className={styles.separador}>
      <h3 className={styles.titulo}>Bandeja de salida</h3>
      <p className={styles.aviso}>
        Correos del sistema: cuentas, contraseñas, reservas, paquetes y pruebas. «Sin enviar» significa que el envío
        estaba apagado cuando se generó el correo.
      </p>

      <div className={styles.presets} role="group" aria-label="Filtrar correos por estado">
        <button type="button" className={styles.btnFantasma} onClick={() => outboxQuery.refetch?.()} disabled={outboxQuery.isFetching}>
          <RotateCw size={14} aria-hidden="true" /> {outboxQuery.isFetching ? 'Actualizando…' : 'Actualizar'}
        </button>
        {ESTADOS.map((e) => (
          <button
            key={e.id}
            type="button"
            className={`${styles.presetBtn} ${estado === e.id ? styles.tabActivo : ''}`}
            aria-pressed={estado === e.id}
            onClick={() => { setEstado(e.id); setPagina(1) }}
          >
            {e.label}
          </button>
        ))}
      </div>

      {outboxQuery.error && (
        <p role="alert" className={`${styles.aviso} ${styles.avisoError}`}>No se pudo cargar la bandeja de correo. Pulsa «Actualizar» para intentar de nuevo.</p>
      )}

      {outboxQuery.isLoading && filas.length === 0 ? (
        <p className={styles.empty}>Cargando…</p>
      ) : filas.length === 0 ? (
        <p className={styles.empty}>No hay correos {estado !== 'all' ? `con estado «${ESTADO_LABEL[estado]?.toLowerCase()}»` : 'registrados'}.</p>
      ) : (
        <div className={styles.tablaWrap}>
          <table className={styles.tabla}>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Para</th>
                <th>Asunto</th>
                <th>Tipo</th>
                <th>Estado</th>
                <th>Intentos</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.id ?? `${f.toEmail}-${f.createdAt}`}>
                  <td className={styles.tdMuted}>{fechaHora(f.sentAt ?? f.createdAt)}</td>
                  <td>
                    <span className={styles.para}>{f.toEmail}</span>
                    {f.toName && <span className={styles.paraNombre}>{f.toName}</span>}
                  </td>
                  <td>
                    {f.subject || '—'}
                    {f.status === 'failed' && f.errorMessage && <span className={styles.sub}>{mensajeFalloSmtp(f.errorMessage)}</span>}
                  </td>
                  <td className={styles.tdMuted}>{TIPO_LABEL[f.templateKey] ?? (f.templateKey || '—')}</td>
                  <td><span className={`${styles.estado} ${styles[`estado_${f.status}`] ?? ''}`}>{ESTADO_LABEL[f.status] ?? f.status ?? '—'}</span></td>
                  <td className={styles.tdMuted}>{f.attempts ?? 0}</td>
                  <td>
                    {f.status === 'failed' ? (
                      <button type="button" className={styles.btnFantasma} onClick={() => reintentar(f)} disabled={reintentando === f.id}>
                        <RotateCw size={14} aria-hidden="true" /> {reintentando === f.id ? 'Reintentando…' : 'Reintentar'}
                      </button>
                    ) : (
                      <span className={styles.tdMuted}>—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPaginas > 1 && (
        <div className={styles.paginacion}>
          <button type="button" className={styles.presetBtn} onClick={() => setPagina((p) => Math.max(1, p - 1))} disabled={pagina <= 1}>
            <ChevronLeft size={16} aria-hidden="true" /> Anterior
          </button>
          <span className={styles.paginaTexto}>Página {pagina} de {totalPaginas}</span>
          <button type="button" className={styles.presetBtn} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))} disabled={pagina >= totalPaginas}>
            Siguiente <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}

export default function ConfiguracionCorreoSection() {
  const enabled = useApiMode
  const configQuery = useEmailConfigQuery({ enabled })
  const updateMutation = useUpdateEmailConfigMutation()
  const testMutation = useSendTestEmailMutation()

  const datos = configQuery.data
  const [datosVista, setDatosVista] = useState(datos)
  const [form, setForm] = useState(() => formDesdeApi(datos ?? {}))
  const [nuevaPassword, setNuevaPassword] = useState('')
  const [verPassword, setVerPassword] = useState(false)
  const [destinoPrueba, setDestinoPrueba] = useState(datos?.fromAddress ?? '')

  // Cuando llegan (o cambian) los datos del servidor, el formulario se vuelve a llenar.
  if (datos !== datosVista) {
    setDatosVista(datos)
    if (datos) {
      setForm(formDesdeApi(datos))
      setDestinoPrueba((prev) => prev || datos.fromAddress || '')
    }
  }

  const cambiar = (campo, valor) => setForm((prev) => ({ ...prev, [campo]: valor }))

  const aplicarPreset = (preset) => {
    setForm((prev) => ({
      ...prev,
      provider: 'smtp',
      smtpHost: preset.smtpHost,
      smtpPort: preset.smtpPort,
      seguridad: preset.seguridad,
      smtpUsername: preset.smtpUsername ?? prev.smtpUsername,
      fromAddress: preset.fromAddress ?? prev.fromAddress,
      fromName: preset.fromName ?? prev.fromName,
    }))
  }

  const handleGuardar = async () => {
    if (!isValidEmail(form.fromAddress)) {
      toast.error('Escribe un correo remitente válido, por ejemplo contacto@casascarlatta.mx.')
      return
    }
    if (!isPositivePort(form.smtpPort)) {
      toast.error('El puerto debe ser un número entre 1 y 65535 (normalmente 465 o 587).')
      return
    }
    try {
      await updateMutation.mutateAsync(construirPayload(form, datos ?? {}, nuevaPassword))
      setNuevaPassword('')
      toast.success('Configuración de correo guardada.')
    } catch {
      toast.error('No se pudo guardar la configuración de correo. Revisa los datos e intenta de nuevo.')
    }
  }

  const handleProbar = async () => {
    if (!isValidEmail(destinoPrueba)) {
      toast.error('Escribe un correo válido para enviar la prueba.')
      return
    }
    try {
      const response = await testMutation.mutateAsync({ toEmail: destinoPrueba.trim() })
      const estado = String(response?.status ?? '').toLowerCase()
      if (estado === 'failed') toast.error(mensajeFalloSmtp(response?.error_message ?? response?.errorMessage ?? response?.message ?? ''))
      else if (estado === 'skipped') toast('El envío está apagado: el correo quedó registrado como «Sin enviar».')
      else if (estado === 'pending') toast('Correo de prueba en cola de envío.')
      else toast.success(`Correo de prueba enviado a ${destinoPrueba.trim()}.`)
    } catch (error) {
      const data = error?.response?.data ?? {}
      toast.error(mensajeFalloSmtp(data.error_message ?? data.message ?? error?.message ?? ''))
    }
  }

  if (!enabled) {
    return <p className={styles.aviso}>La configuración de correo solo está disponible con el servidor conectado.</p>
  }

  if (configQuery.isLoading) return <p className={styles.aviso}>Cargando configuración de correo…</p>

  if (configQuery.error && !datos) {
    return (
      <div>
        <p role="alert" className={`${styles.aviso} ${styles.avisoError}`}>No se pudo cargar la configuración de correo.</p>
        <button type="button" className={styles.btnSecundario} onClick={() => configQuery.refetch?.()}>Reintentar</button>
      </div>
    )
  }

  const tienePassword = Boolean(datos?.smtpPasswordSet)
  const envioActivo = Boolean(datos?.emailEnabled)

  return (
    <div className={styles.wrap}>
      <p className={styles.aviso}>
        Envío real por SMTP — el mismo servidor de correo que usa «olvidé mi contraseña». La contraseña nunca se
        muestra de vuelta; solo se guarda una nueva cuando escribes algo en ese campo.
      </p>

      <div className={styles.presets}>
        {PROVEEDORES_CORREO.map((p) => (
          <button key={p.id} type="button" className={styles.presetBtn} onClick={() => aplicarPreset(p)}>
            {p.label}
          </button>
        ))}
      </div>

      <div className={styles.formGrid}>
        <div className={styles.field}>
          <label htmlFor="correo-host">Host SMTP</label>
          <input id="correo-host" value={form.smtpHost} placeholder="smtp.gmail.com" onChange={(e) => cambiar('smtpHost', e.target.value)} />
        </div>
        <div className={styles.field}>
          <label htmlFor="correo-puerto">Puerto</label>
          <input id="correo-puerto" type="number" inputMode="numeric" min="1" value={form.smtpPort} onChange={(e) => cambiar('smtpPort', e.target.value)} />
        </div>
        <div className={styles.field}>
          <label htmlFor="correo-seguridad">Seguridad</label>
          <select id="correo-seguridad" value={form.seguridad} onChange={(e) => cambiar('seguridad', e.target.value)}>
            {Object.entries(SEGURIDAD_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor="correo-usuario">Usuario</label>
          <input id="correo-usuario" autoComplete="off" value={form.smtpUsername} placeholder="contacto@casascarlatta.mx" onChange={(e) => cambiar('smtpUsername', e.target.value)} />
        </div>
        <div className={styles.field}>
          <label htmlFor="correo-password">{tienePassword ? 'Nueva contraseña (ya hay una guardada)' : 'Contraseña'}</label>
          <div className={styles.passwordWrap}>
            <input
              id="correo-password"
              type={verPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={nuevaPassword}
              placeholder={tienePassword ? 'Dejar vacío para no cambiarla' : ''}
              onChange={(e) => setNuevaPassword(e.target.value)}
            />
            <button
              type="button"
              className={styles.ojo}
              onClick={() => setVerPassword((v) => !v)}
              aria-label={verPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              aria-pressed={verPassword}
            >
              {verPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
            </button>
          </div>
          {form.smtpHost === 'smtp.gmail.com' && <p className={styles.ayuda}>Para Gmail usa una contraseña de aplicación, no la de tu cuenta.</p>}
        </div>
        <div className={styles.field}>
          <label htmlFor="correo-from-address">Correo remitente</label>
          <input id="correo-from-address" type="email" value={form.fromAddress} placeholder="contacto@casascarlatta.mx" onChange={(e) => cambiar('fromAddress', e.target.value)} />
        </div>
        <div className={styles.field}>
          <label htmlFor="correo-from-name">Nombre remitente</label>
          <input id="correo-from-name" value={form.fromName} placeholder="Casa Scarlatta" onChange={(e) => cambiar('fromName', e.target.value)} />
        </div>
        <div className={styles.fieldFull}>
          <label className={styles.checkLabel}>
            <input type="checkbox" checked={form.emailEnabled} onChange={(e) => cambiar('emailEnabled', e.target.checked)} />
            Habilitar envío de correos
          </label>
        </div>
      </div>

      <div className={styles.botones}>
        <button type="button" className={styles.btnPrimario} onClick={handleGuardar} disabled={updateMutation.isPending}>
          {updateMutation.isPending ? 'Guardando…' : 'Guardar'}
        </button>
      </div>

      <div className={`${styles.formGrid} ${styles.separador}`}>
        <div className={styles.field}>
          <label htmlFor="correo-prueba">Enviar correo de prueba a</label>
          <input id="correo-prueba" type="email" value={destinoPrueba} placeholder="tucorreo@ejemplo.com" onChange={(e) => setDestinoPrueba(e.target.value)} />
        </div>
      </div>
      <div className={styles.botones}>
        <button type="button" className={styles.btnSecundario} onClick={handleProbar} disabled={testMutation.isPending || !envioActivo}>
          {testMutation.isPending ? 'Enviando…' : 'Enviar correo de prueba'}
        </button>
      </div>
      {!envioActivo && <p className={styles.aviso} style={{ marginTop: 10 }}>Habilita el envío y guarda antes de poder probar.</p>}

      <Bandeja />
    </div>
  )
}
