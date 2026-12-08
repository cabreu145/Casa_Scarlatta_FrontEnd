import { useState } from 'react'
import { createPortal } from 'react-dom'
import adminStyles from '../../AdminPanel.module.css'
import styles from './RolesAccesos.module.css'

// Qué panel ve el rol. El código interno lo arma el backend; aquí solo se elige en palabras.
const TIPOS_DE_ROL = [
  { value: 'cajero_pos', label: 'Recepción y caja', ayuda: 'Entra al panel de administración, solo a lo que le permitas.' },
  { value: 'coach', label: 'Coach', ayuda: 'Entra al panel de coach con su agenda y sus clases.' },
  { value: 'admin', label: 'Administración con acceso limitado', ayuda: 'Panel de administración completo, pero solo con los permisos que le des.' },
]

function codigoDesdeNombre(nombre) {
  return String(nombre ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
}

/**
 * Crear o editar un rol personalizado (nombre, descripción y tipo de panel).
 * Los permisos se eligen después con las tarjetas, igual que en los demás roles.
 */
export default function RoleEditorModal({
  open = false,
  mode = 'create',
  role = null,
  copiarDe = null,
  isSaving = false,
  onClose,
  onSave,
}) {
  if (!open) return null
  return createPortal(
    <FormularioRol key={role?.id ?? 'nuevo'} mode={mode} role={role} copiarDe={copiarDe} isSaving={isSaving} onClose={onClose} onSave={onSave} />,
    document.body,
  )
}

function FormularioRol({ mode, role, copiarDe, isSaving, onClose, onSave }) {
  const esEdicion = mode === 'edit'
  const [nombre, setNombre] = useState(role?.name ?? '')
  const [descripcion, setDescripcion] = useState(role?.description ?? '')
  const [tipo, setTipo] = useState(role?.baseRole && role.baseRole !== 'cliente' ? role.baseRole : 'cajero_pos')
  const [copiar, setCopiar] = useState(Boolean(copiarDe))
  const [error, setError] = useState('')

  const guardar = (event) => {
    event.preventDefault()
    const limpio = nombre.trim()
    if (limpio.length < 3) {
      setError('Escribe un nombre de al menos 3 letras, por ejemplo «Recepción».')
      return
    }
    const codigo = codigoDesdeNombre(limpio)
    if (!esEdicion && !codigo) {
      setError('Usa letras o números en el nombre.')
      return
    }
    setError('')
    onSave?.({
      ...(esEdicion ? {} : { code: codigo, permissionKeys: copiar && copiarDe ? copiarDe.permissionKeys : [] }),
      name: limpio,
      description: descripcion.trim(),
      baseRole: tipo,
    })
  }

  const ayudaTipo = TIPOS_DE_ROL.find((t) => t.value === tipo)?.ayuda

  return (
    <div className={`${adminStyles.modalOverlay} ${adminStyles.open}`} role="presentation" onClick={(e) => { if (e.target === e.currentTarget && !isSaving) onClose?.() }}>
      <div className={adminStyles.modal} role="dialog" aria-modal="true" aria-labelledby="rol-form-titulo" style={{ maxWidth: 520, width: 'min(92vw, 520px)', maxHeight: '90vh', overflowY: 'auto' }}>
        <div className={adminStyles.modalHeader}>
          <div id="rol-form-titulo" className={adminStyles.modalTitle}>{esEdicion ? `Editar ${role?.name ?? 'rol'}` : 'Crear rol'}</div>
          <button type="button" className={adminStyles.modalClose} onClick={onClose} aria-label="Cerrar" disabled={isSaving}>×</button>
        </div>

        <form className={`${styles.root} ${styles.form}`} onSubmit={guardar} noValidate>
          <div className={styles.campo}>
            <label htmlFor="rol-nombre">Nombre del rol</label>
            <input id="rol-nombre" value={nombre} maxLength={60} placeholder="Recepción" autoFocus onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className={styles.campo}>
            <label htmlFor="rol-descripcion">¿Qué hace? (opcional)</label>
            <textarea id="rol-descripcion" rows={2} value={descripcion} maxLength={200} placeholder="Atiende el mostrador, cobra paquetes y agenda clases." onChange={(e) => setDescripcion(e.target.value)} />
          </div>
          <div className={styles.campo}>
            <label htmlFor="rol-tipo">¿Qué panel usa?</label>
            <select id="rol-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {TIPOS_DE_ROL.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
            {ayudaTipo && <small>{ayudaTipo}</small>}
          </div>
          {!esEdicion && copiarDe && (
            <label className={styles.check}>
              <input type="checkbox" checked={copiar} onChange={(e) => setCopiar(e.target.checked)} />
              Empezar con los mismos permisos que «{copiarDe.name}»
            </label>
          )}
          {error && <p role="alert" className={styles.pasoAyuda} style={{ color: '#fca5a5' }}>{error}</p>}
          <div className={styles.formBotones}>
            <button type="button" onClick={onClose} disabled={isSaving}>Cancelar</button>
            <button type="submit" className={styles.primary} disabled={isSaving}>
              {isSaving ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear rol'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
