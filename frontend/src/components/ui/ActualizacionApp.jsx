import { useEffect, useRef, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'
import { observarActualizaciones } from '@/lib/actualizaciones'
import styles from './ActualizacionApp.module.css'

/**
 * Aviso «Actualización disponible» (igual que Barberclub): cuando se publica una versión nueva,
 * aparece un botón flotante; al tocarlo, un diálogo permite recargar ahora o más tarde.
 */
export default function ActualizacionApp() {
  const [disponible, setDisponible] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const dialogo = useRef(null)

  useEffect(() => {
    if (!import.meta.env.PROD || typeof __APP_VERSION__ === 'undefined') return undefined
    return observarActualizaciones({
      version: __APP_VERSION__,
      onCambio: (hayCambios) => {
        setDisponible(hayCambios)
        if (!hayCambios) setAbierto(false)
      },
    })
  }, [])

  useEffect(() => {
    const el = dialogo.current
    if (!el) return
    if (abierto && !el.open) el.showModal?.()
    if (!abierto && el.open) el.close?.()
  }, [abierto])

  if (!disponible) return null

  return (
    <>
      <button type="button" className={styles.aviso} onClick={() => setAbierto(true)} aria-haspopup="dialog">
        <RefreshCw size={18} aria-hidden="true" />
        Actualización disponible
      </button>
      <dialog
        ref={dialogo}
        className={styles.dialogo}
        onClose={() => setAbierto(false)}
        aria-labelledby="actualizacion-titulo"
        aria-describedby="actualizacion-descripcion"
      >
        <button type="button" className={styles.cerrar} onClick={() => setAbierto(false)} aria-label="Cerrar"><X size={20} /></button>
        <h2 id="actualizacion-titulo">Hay una nueva versión</h2>
        <p id="actualizacion-descripcion">
          Guarda lo que estés haciendo (un cobro, una reserva o un formulario) antes de actualizar. La página se recargará sola.
        </p>
        <div className={styles.acciones}>
          <button type="button" autoFocus onClick={() => setAbierto(false)}>Más tarde</button>
          <button type="button" className={styles.actualizar} onClick={() => window.location.reload()}>
            <RefreshCw size={18} aria-hidden="true" />Actualizar ahora
          </button>
        </div>
      </dialog>
    </>
  )
}
