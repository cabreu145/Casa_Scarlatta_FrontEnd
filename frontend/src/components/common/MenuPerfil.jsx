import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Home, LogOut } from 'lucide-react'
import styles from './MenuPerfil.module.css'

/**
 * Chip del perfil (arriba a la derecha) con menú «Ir al inicio» y «Cerrar sesión».
 * Mismo comportamiento que el del panel de administración; `tono` = 'oscuro' (coach) o 'claro' (cliente).
 */
export default function MenuPerfil({ nombre, detalle, correo, avatar, tono = 'oscuro', onInicio, onCerrarSesion }) {
  const [abierto, setAbierto] = useState(false)
  const ref = useRef(null)
  const nombreVisible = (nombre || 'Mi cuenta').trim() || 'Mi cuenta'

  useEffect(() => {
    if (!abierto) return undefined
    const alClicFuera = (e) => { if (ref.current && !ref.current.contains(e.target)) setAbierto(false) }
    const alTeclear = (e) => { if (e.key === 'Escape') setAbierto(false) }
    document.addEventListener('mousedown', alClicFuera)
    document.addEventListener('keydown', alTeclear)
    return () => {
      document.removeEventListener('mousedown', alClicFuera)
      document.removeEventListener('keydown', alTeclear)
    }
  }, [abierto])

  const elegir = (accion) => () => { setAbierto(false); accion?.() }

  return (
    <div className={`${styles.wrap} ${tono === 'claro' ? styles.claro : styles.oscuro}`} ref={ref}>
      <button
        type="button"
        className={styles.chip}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={`Menú de ${nombreVisible}`}
        onClick={() => setAbierto((v) => !v)}
      >
        <span className={styles.texto}>
          <span className={styles.nombre}>{nombreVisible}</span>
          {detalle && <span className={styles.detalle}>{detalle}</span>}
        </span>
        {avatar ?? <span className={styles.avatar} aria-hidden="true">{nombreVisible.charAt(0).toUpperCase()}</span>}
        <ChevronDown size={14} className={`${styles.flecha} ${abierto ? styles.flechaAbierta : ''}`} aria-hidden="true" />
      </button>
      {abierto && (
        <div className={styles.menu} role="menu" aria-label="Menú del perfil">
          <div className={styles.cabecera}>
            <span className={styles.nombre}>{nombreVisible}</span>
            {(correo || detalle) && <span className={styles.detalle}>{correo || detalle}</span>}
          </div>
          <button type="button" role="menuitem" className={styles.item} onClick={elegir(onInicio)}>
            <Home size={16} aria-hidden="true" />
            Ir al inicio
          </button>
          <button type="button" role="menuitem" className={styles.item} onClick={elegir(onCerrarSesion)}>
            <LogOut size={16} aria-hidden="true" />
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  )
}
