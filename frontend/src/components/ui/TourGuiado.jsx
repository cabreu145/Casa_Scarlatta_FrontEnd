import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import styles from './TourGuiado.module.css'

/**
 * Tutorial paso a paso (guía 109, P2) sin dependencias externas.
 * steps: [{ target: 'valor de data-tour', title, text }]. Si el elemento no está en pantalla, el paso se muestra centrado.
 */
export default function TourGuiado({ steps = [], open, onClose, storageKey }) {
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState(null)
  const step = steps[index]

  const finish = useCallback(() => {
    if (storageKey) {
      try { localStorage.setItem(storageKey, 'visto') } catch { /* sin almacenamiento: no pasa nada */ }
    }
    setIndex(0)
    onClose?.()
  }, [onClose, storageKey])

  useLayoutEffect(() => {
    if (!open || !step) return undefined
    const element = step.target ? document.querySelector(`[data-tour="${step.target}"]`) : null
    if (!element) return undefined
    element.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const update = () => {
      const box = element.getBoundingClientRect()
      setRect({ target: step.target, top: box.top, left: box.left, width: box.width, height: box.height })
    }
    update()
    const timer = window.setTimeout(update, 350)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, step])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') finish()
      if (event.key === 'ArrowRight' && index < steps.length - 1) setIndex((value) => value + 1)
      if (event.key === 'ArrowLeft' && index > 0) setIndex((value) => value - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, index, steps.length, finish])

  if (!open || !step) return null

  const padding = 6
  // Solo se usa la medida si corresponde al paso actual; si el paso no tiene elemento, va centrado.
  const highlight = rect && step.target && rect.target === step.target
    ? { top: rect.top - padding, left: rect.left - padding, width: rect.width + padding * 2, height: rect.height + padding * 2 }
    : null
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 800
  const placeAbove = highlight && highlight.top + highlight.height > viewportHeight * 0.6
  const popoverStyle = highlight
    ? placeAbove
      ? { bottom: Math.max(12, viewportHeight - highlight.top + 12) }
      : { top: Math.min(viewportHeight - 200, highlight.top + highlight.height + 12) }
    : { top: '50%', transform: 'translateY(-50%)' }

  return createPortal(
    <div className={styles.layer} role="dialog" aria-modal="true" aria-label={`Tutorial: ${step.title}`}>
      {highlight ? (
        <div className={styles.spotlight} style={highlight} />
      ) : (
        <div className={styles.backdrop} />
      )}
      <div className={styles.popover} style={popoverStyle}>
        <div className={styles.progress}>Paso {index + 1} de {steps.length}</div>
        <div className={styles.title}>{step.title}</div>
        <div className={styles.text}>{step.text}</div>
        <div className={styles.actions}>
          <button type="button" className={styles.ghost} onClick={finish}>Salir</button>
          <div className={styles.nav}>
            {index > 0 && (
              <button type="button" className={styles.ghost} onClick={() => setIndex((value) => value - 1)}>Anterior</button>
            )}
            {index < steps.length - 1 ? (
              <button type="button" className={styles.primary} onClick={() => setIndex((value) => value + 1)}>Siguiente</button>
            ) : (
              <button type="button" className={styles.primary} onClick={finish}>Entendido</button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
