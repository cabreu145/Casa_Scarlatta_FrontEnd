import { filasConProporcion } from './finanzasUtils'
import styles from './BarrasProporcion.module.css'

const formatMoneyMx = (value) => new Intl.NumberFormat('es-MX', {
  style: 'currency', currency: 'MXN', minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(Number(value) || 0)

/**
 * Lista con barras de proporción: «Efectivo $1,200 · 60 %».
 * filas: [{ id, etiqueta, detalle?, monto }]
 */
export default function BarrasProporcion({ filas = [], vacio = 'Sin movimientos en este rango.', color = 'var(--blush)' }) {
  const visibles = filasConProporcion(filas)
  if (!visibles.length) return <p className={styles.vacio}>{vacio}</p>
  return (
    <ul className={styles.lista}>
      {visibles.map((fila) => (
        <li key={fila.id ?? fila.etiqueta} className={styles.fila}>
          <div className={styles.linea}>
            <span className={styles.etiqueta}>{fila.etiqueta}</span>
            <span className={styles.monto}>{formatMoneyMx(fila.monto)}</span>
          </div>
          <div className={styles.barra} aria-hidden="true">
            <span style={{ width: `${Math.max(fila.porcentaje, 2)}%`, background: color }} />
          </div>
          <div className={styles.detalle}>
            {fila.porcentaje}% del total{fila.detalle ? ` · ${fila.detalle}` : ''}
          </div>
        </li>
      ))}
    </ul>
  )
}
