import { useMemo, useState } from 'react'
import styles from './IngresosPorDia.module.css'
import { inicialDia, nombreDia, numeroDia, resumenSerie, serieDiaria } from './finanzasUtils'

function dinero(value) {
  const n = Number(value ?? 0)
  return `$${n.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`
}

/**
 * G1 — Dinero que entró por día: columnas del día más antiguo (izquierda) al más reciente.
 * Punto rojo si ese día hubo gastos. Al tocar una columna (o con ‹ ›) se ve el detalle del día.
 */
export default function IngresosPorDia({ items = [], from, to, isLoading = false }) {
  const serie = useMemo(() => serieDiaria(items, from, to), [items, from, to])
  const resumen = useMemo(() => resumenSerie(serie), [serie])
  const [seleccion, setSeleccion] = useState(null)

  const indiceSeleccionado = (() => {
    const idx = serie.findIndex((dia) => dia.fecha === seleccion)
    return idx >= 0 ? idx : serie.length - 1
  })()
  const dia = serie[indiceSeleccionado] ?? null
  const max = Math.max(...serie.map((d) => d.entroMxn), 1)

  const mover = (delta) => {
    const siguiente = serie[indiceSeleccionado + delta]
    if (siguiente) setSeleccion(siguiente.fecha)
  }

  if (isLoading) return <div className={styles.vacio}>Cargando…</div>
  if (serie.length === 0) return <div className={styles.vacio}>Sin ventas ni gastos en este rango.</div>

  return (
    <div className={styles.wrap}>
      <div className={styles.resumen}>
        <div>
          <span>Total</span>
          <strong>{dinero(resumen.total)}</strong>
        </div>
        <div>
          <span>Promedio por día con venta</span>
          <strong>{dinero(resumen.promedio)}</strong>
        </div>
        <div>
          <span>Mejor día</span>
          <strong>{resumen.mejor ? `${dinero(resumen.mejor.entroMxn)}` : '—'}</strong>
          {resumen.mejor && <small>{nombreDia(resumen.mejor.fecha)}</small>}
        </div>
      </div>

      <div className={styles.grafica} role="listbox" aria-label="Dinero que entró por día">
        {serie.map((d) => {
          const alto = d.entroMxn > 0 ? Math.max(4, Math.round((d.entroMxn / max) * 100)) : 0
          const activo = dia?.fecha === d.fecha
          return (
            <button
              key={d.fecha}
              type="button"
              role="option"
              aria-selected={activo}
              aria-label={`${nombreDia(d.fecha)}: entró ${dinero(d.entroMxn)}`}
              className={`${styles.columna} ${activo ? styles.activa : ''}`}
              onClick={() => setSeleccion(d.fecha)}
            >
              <span className={styles.barraZona}>
                <span className={styles.barra} style={{ height: `${alto}%` }} />
              </span>
              <span className={styles.numero}>{numeroDia(d.fecha)}</span>
              <span className={styles.inicial}>{inicialDia(d.fecha)}</span>
              {d.gastosMxn > 0 && <span className={styles.puntoGasto} aria-hidden="true" />}
            </button>
          )
        })}
      </div>

      {dia && (
        <div className={styles.detalle}>
          <button type="button" className={styles.flecha} onClick={() => mover(-1)} disabled={indiceSeleccionado <= 0} aria-label="Día anterior">‹</button>
          <div className={styles.detalleTexto}>
            <strong>{nombreDia(dia.fecha)}</strong>
            <span>
              Entró {dinero(dia.entroMxn)} · Gastos {dinero(dia.gastosMxn)} · Quedó {dinero(dia.quedoMxn)}
            </span>
          </div>
          <button type="button" className={styles.flecha} onClick={() => mover(1)} disabled={indiceSeleccionado >= serie.length - 1} aria-label="Día siguiente">›</button>
        </div>
      )}
      <div className={styles.leyenda}><span className={styles.puntoLeyenda} /> Hubo gastos ese día</div>
    </div>
  )
}
