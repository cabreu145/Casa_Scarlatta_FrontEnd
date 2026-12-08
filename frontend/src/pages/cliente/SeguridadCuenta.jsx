import { useState } from 'react'
import toast from 'react-hot-toast'
import { Check, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react'
import { changePasswordApi } from '@/services/authPasswordResetApiService'
import st from './PerfilPremium.module.css'

const MINIMO = 8

function mensajeError(error) {
  if (error?.code === 'CURRENT_PASSWORD_INVALID') return 'Tu contraseña actual no es correcta. Revísala e inténtalo otra vez.'
  if (error?.code === 'PASSWORD_UNCHANGED') return 'La nueva contraseña debe ser distinta a la que ya usas.'
  if (error?.status === 422) return `La nueva contraseña debe tener al menos ${MINIMO} caracteres.`
  return 'No pudimos cambiar tu contraseña. Revisa tu conexión e inténtalo de nuevo.'
}

function CampoClave({ id, etiqueta, valor, onCambio, autoComplete }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className={st.campo}>
      <label htmlFor={id} className={st.etiqueta}>{etiqueta}</label>
      <div className={st.claveWrap}>
        <input
          id={id}
          className={st.input}
          type={visible ? 'text' : 'password'}
          value={valor}
          autoComplete={autoComplete}
          onChange={(e) => onCambio(e.target.value)}
        />
        <button
          type="button"
          className={st.ojo}
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
    </div>
  )
}

/** Tarjeta «Seguridad» del perfil del cliente: cambiar contraseña (cierra las demás sesiones). */
export default function SeguridadCuenta() {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [confirmar, setConfirmar] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const reglas = [
    { ok: nueva.length >= MINIMO, texto: `Al menos ${MINIMO} caracteres` },
    { ok: /\d/.test(nueva), texto: 'Incluye un número' },
    { ok: nueva.length > 0 && nueva === confirmar, texto: 'Las dos contraseñas coinciden' },
  ]
  const listo = actual.length > 0 && reglas.every((r) => r.ok)

  async function enviar(e) {
    e.preventDefault()
    if (!listo || guardando) return
    setGuardando(true)
    setError('')
    try {
      const respuesta = await changePasswordApi({ currentPassword: actual, newPassword: nueva })
      if (respuesta?.access_token) localStorage.setItem('token', respuesta.access_token)
      setActual('')
      setNueva('')
      setConfirmar('')
      toast.success('Listo, cambiaste tu contraseña. Cerramos tu sesión en los demás dispositivos.')
    } catch (err) {
      setError(mensajeError(err))
    } finally {
      setGuardando(false)
    }
  }

  return (
    <section className={st.tarjeta} aria-labelledby="seguridad-titulo">
      <header className={st.cabecera}>
        <span className={st.iconoCabecera} aria-hidden="true"><ShieldCheck size={20} /></span>
        <div>
          <h3 id="seguridad-titulo" className={st.titulo}>Seguridad</h3>
          <p className={st.subtitulo}>
            Si perdiste tu teléfono o entraste desde un equipo ajeno, cambia tu contraseña:
            cerraremos tu sesión en todos los demás dispositivos.
          </p>
        </div>
      </header>

      <form className={st.cuerpo} onSubmit={enviar} noValidate>
        <CampoClave id="clave-actual" etiqueta="Contraseña actual" valor={actual} onCambio={setActual} autoComplete="current-password" />
        <div className={st.fila}>
          <CampoClave id="clave-nueva" etiqueta="Nueva contraseña" valor={nueva} onCambio={setNueva} autoComplete="new-password" />
          <CampoClave id="clave-confirmar" etiqueta="Repite la nueva contraseña" valor={confirmar} onCambio={setConfirmar} autoComplete="new-password" />
        </div>

        <ul className={st.reglas} aria-label="Requisitos de la contraseña">
          {reglas.map((r) => (
            <li key={r.texto} className={r.ok ? st.reglaOk : undefined}>
              <span className={st.reglaIcono} aria-hidden="true">{r.ok ? <Check size={12} /> : null}</span>
              {r.texto}
            </li>
          ))}
        </ul>

        {error && <p className={st.error} role="alert">{error}</p>}

        <div className={st.acciones}>
          <button type="submit" className={st.btnPrincipal} disabled={!listo || guardando}>
            <KeyRound size={16} aria-hidden="true" />
            {guardando ? 'Cambiando…' : 'Cambiar contraseña'}
          </button>
        </div>
      </form>
    </section>
  )
}
