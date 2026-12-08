import { useRef } from 'react'
import styles from './PestanasGrandes.module.css'

/**
 * Pestañas grandes y claras (guía 109, P1): cada pestaña muestra un título, una línea de ayuda y un contador opcional.
 * Accesibles con teclado (flechas izquierda/derecha, Inicio, Fin).
 */
export default function PestanasGrandes({ tabs = [], value, onChange, ariaLabel = 'Secciones', idPrefix = 'pestana' }) {
  const refs = useRef([])

  const focusTab = (index) => {
    const total = tabs.length
    if (!total) return
    const next = (index + total) % total
    refs.current[next]?.focus()
    onChange?.(tabs[next].id)
  }

  const handleKeyDown = (event, index) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); focusTab(index + 1) }
    if (event.key === 'ArrowLeft') { event.preventDefault(); focusTab(index - 1) }
    if (event.key === 'Home') { event.preventDefault(); focusTab(0) }
    if (event.key === 'End') { event.preventDefault(); focusTab(tabs.length - 1) }
  }

  return (
    <div className={styles.tabs} role="tablist" aria-label={ariaLabel} style={{ '--tabs-count': tabs.length }}>
      {tabs.map((tab, index) => {
        const selected = tab.id === value
        return (
          <button
            key={tab.id}
            ref={(node) => { refs.current[index] = node }}
            id={`${idPrefix}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            className={`${styles.tab}${selected ? ` ${styles.active}` : ''}`}
            onClick={() => onChange?.(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            data-tour={tab.tourId}
          >
            {tab.icon && <span className={styles.icon} aria-hidden="true">{tab.icon}</span>}
            <span className={styles.text}>
              <span className={styles.title}>
                {tab.label}
                {tab.badge !== undefined && tab.badge !== null && tab.badge !== '' && (
                  <span className={styles.badge}>{tab.badge}</span>
                )}
              </span>
              {tab.description && <span className={styles.description}>{tab.description}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export function PanelPestana({ id, idPrefix = 'pestana', active, children }) {
  if (!active) return null
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`}>
      {children}
    </div>
  )
}
