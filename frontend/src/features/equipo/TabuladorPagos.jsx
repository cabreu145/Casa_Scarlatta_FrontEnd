import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import { Download, Plus } from 'lucide-react'
import adminStyles from '@/pages/admin/AdminPanel.module.css'
import PosEntityModal from '@/pages/admin/components/PosEntityModal'
import {
  useCreatePayTableMutation,
  useDeletePayTableMutation,
  usePayTableQuery,
  useUpdatePayTableMutation,
} from '@/hooks/useApiQueries'
import { downloadCsvFromRows } from '@/utils/reportExport'
import { dinero } from './pagoEquipoUtils'
import styles from './PagoEquipo.module.css'

// El backend solo paga clases de estas disciplinas.
const DISCIPLINAS = [
  { value: 'slow', label: 'Slow' },
  { value: 'stryde', label: 'Stryde' },
]

const FORM_VACIO = { discipline: 'slow', minAttendees: '', maxAttendees: '', payMxn: '', isActive: true }

function mensajeError(error, respaldo) {
  if (error?.code === 'PAY_TABLE_RANGE_OVERLAP') return 'Ese rango se cruza con otro de la misma disciplina. Ajusta el mínimo o el máximo.'
  if (error?.code === 'INVALID_DISCIPLINE') return 'Elige una disciplina de la lista (Slow o Stryde).'
  if (error?.code === 'PAY_TABLE_INVALID_RANGE') return 'Revisa el rango: el mínimo no puede ser mayor que el máximo y el pago debe ser mayor a $0.'
  return error?.message || respaldo
}

/**
 * Tabulador de pagos por clase: cuánto gana un coach según la disciplina y los asistentes.
 * Vive dentro de «Pago al equipo» porque es lo que define el pago de cada clase.
 */
export default function TabuladorPagos({ canManage = false }) {
  const query = usePayTableQuery({ enabled: true })
  const createMutation = useCreatePayTableMutation()
  const updateMutation = useUpdatePayTableMutation()
  const deleteMutation = useDeletePayTableMutation()
  const [editor, setEditor] = useState(null) // { id, form }

  const items = useMemo(() => {
    const lista = [...(query.data?.items ?? [])]
    return lista.sort((a, b) => String(a.discipline).localeCompare(String(b.discipline), 'es') || Number(a.minAttendees) - Number(b.minAttendees))
  }, [query.data])
  const activos = items.filter((item) => item.isActive).length
  const disciplinas = new Set(items.map((item) => String(item.discipline).toLowerCase())).size
  const guardando = createMutation.isPending || updateMutation.isPending

  const abrirEditor = (item = null) => {
    if (!canManage) return
    setEditor(item
      ? {
        id: item.id ?? null,
        form: {
          discipline: String(item.discipline ?? 'slow').toLowerCase(),
          minAttendees: String(item.minAttendees ?? ''),
          maxAttendees: String(item.maxAttendees ?? ''),
          payMxn: String(item.payMxn ?? ''),
          isActive: Boolean(item.isActive),
        },
      }
      : { id: null, form: { ...FORM_VACIO } })
  }

  const cambiar = (campo, valor) => setEditor((actual) => ({ ...actual, form: { ...actual.form, [campo]: valor } }))

  const guardar = async () => {
    if (!editor) return
    const { form } = editor
    if (!String(form.discipline).trim()) {
      toast.error('Escribe la disciplina.')
      return
    }
    if (form.minAttendees === '' || form.maxAttendees === '' || form.payMxn === '') {
      toast.error('Completa mínimo, máximo y pago.')
      return
    }
    try {
      if (editor.id) {
        await updateMutation.mutateAsync({ id: editor.id, ...form })
        toast.success('Rango actualizado')
      } else {
        await createMutation.mutateAsync(form)
        toast.success('Rango creado')
      }
      setEditor(null)
    } catch (error) {
      toast.error(mensajeError(error, 'No se pudo guardar el rango. Intenta de nuevo.'))
    }
  }

  const alternarActivo = async (item) => {
    try {
      await updateMutation.mutateAsync({
        id: item.id,
        discipline: item.discipline,
        minAttendees: item.minAttendees,
        maxAttendees: item.maxAttendees,
        payMxn: item.payMxn,
        isActive: !item.isActive,
      })
      toast.success(item.isActive ? 'Rango desactivado' : 'Rango activado')
    } catch (error) {
      toast.error(mensajeError(error, 'No se pudo actualizar el rango. Intenta de nuevo.'))
    }
  }

  const eliminar = async (item) => {
    const ok = window.confirm(`¿Eliminar el rango de ${item.discipline} (${item.minAttendees}–${item.maxAttendees} asistentes)? Deja de usarse para calcular pagos y queda como inactivo. Los pagos ya registrados no cambian.`)
    if (!ok) return
    try {
      await deleteMutation.mutateAsync(item.id)
      toast.success('Rango eliminado')
    } catch (error) {
      toast.error(error?.message || 'No se pudo eliminar el rango. Intenta de nuevo.')
    }
  }

  const exportar = () => {
    downloadCsvFromRows({
      rows: items.map((item) => ({
        Disciplina: item.discipline,
        'Mín': item.minAttendees,
        'Máx': item.maxAttendees,
        'Pago MXN': item.payMxn,
        Estado: item.isActive ? 'Activo' : 'Inactivo',
      })),
      headers: ['Disciplina', 'Mín', 'Máx', 'Pago MXN', 'Estado'],
      filename: 'tabulador-pagos.csv',
      emptyMessage: 'No hay rangos para exportar.',
    })
  }

  return (
    <div className={styles.tabulador}>
      <div className={styles.tabuladorCabeza}>
        <div style={{ minWidth: 0 }}>
          <h3 className={styles.tabuladorTitulo}>Tabulador de pagos por clase</h3>
          <p className={styles.muted} style={{ margin: '4px 0 0' }}>
            Cuánto gana el coach por clase según la disciplina y los asistentes. Los cambios aplican a las quincenas que aún no se pagan.
          </p>
        </div>
        <div className={styles.tabuladorBotones}>
          <button type="button" className={styles.btn} onClick={exportar}>
            <Download size={16} aria-hidden="true" /> CSV
          </button>
          {canManage && (
            <button type="button" className={styles.btnPrimary} onClick={() => abrirEditor()}>
              <Plus size={16} aria-hidden="true" /> Nuevo rango
            </button>
          )}
        </div>
      </div>

      <div className={styles.detalleTiles}>
        <div className={`${styles.detalleTile} ${styles.tonoRosa}`}><span>Disciplinas</span><strong>{disciplinas}</strong></div>
        <div className={`${styles.detalleTile} ${styles.tonoVerde}`}><span>Rangos activos</span><strong>{activos}</strong></div>
        <div className={`${styles.detalleTile} ${styles.tonoMorado}`}><span>Rangos inactivos</span><strong>{items.length - activos}</strong></div>
      </div>

      {query.isLoading && <div className={styles.muted}>Cargando tabulador...</div>}
      {query.error && (
        <div className={styles.error} role="alert">
          No se pudo cargar el tabulador.{' '}
          <button type="button" className={styles.btn} onClick={() => query.refetch()}>Reintentar</button>
        </div>
      )}

      {!query.isLoading && !query.error && items.length === 0 && (
        <div className={styles.empty}>
          Aún no hay rangos. {canManage ? 'Agrega uno con «Nuevo rango» para poder calcular el pago de los coaches.' : 'Pide a un administrador que los configure.'}
        </div>
      )}

      {items.length > 0 && (
        <div className={styles.tablaScroll}>
          <table className={`${styles.tablaDetalle} ${styles.tablaTabulador}`}>
            <thead>
              <tr>
                <th>Disciplina</th>
                <th className={styles.num}>Mín. asistentes</th>
                <th className={styles.num}>Máx. asistentes</th>
                <th className={styles.num}>Pago por clase</th>
                <th>Estado</th>
                {canManage && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id ?? `${item.discipline}-${item.minAttendees}-${item.maxAttendees}`} className={item.isActive ? undefined : styles.filaInactiva}>
                  <td className={styles.capital}>{item.discipline}</td>
                  <td className={`${styles.num} ${styles.azul}`}>{item.minAttendees}</td>
                  <td className={`${styles.num} ${styles.azul}`}>{item.maxAttendees}</td>
                  <td className={`${styles.num} ${styles.verde}`}>{dinero(item.payMxn)}</td>
                  <td>
                    <span className={`${styles.estado} ${item.isActive ? styles.estado_pagado : styles.estado_sin}`}>{item.isActive ? 'Activo' : 'Inactivo'}</span>
                  </td>
                  {canManage && (
                    <td>
                      <div className={styles.accionesFila}>
                        <button type="button" className={styles.btn} onClick={() => abrirEditor(item)}>Editar</button>
                        <button type="button" className={styles.btn} onClick={() => alternarActivo(item)} disabled={updateMutation.isPending}>
                          {item.isActive ? 'Desactivar' : 'Activar'}
                        </button>
                        <button type="button" className={styles.btnDanger} onClick={() => eliminar(item)} disabled={deleteMutation.isPending}>Eliminar</button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editor && createPortal(
        <div className={`${adminStyles.modalOverlay} ${adminStyles.open}`}>
          <PosEntityModal
            title={editor.id ? 'Editar rango' : 'Nuevo rango'}
            ariaLabel="Rango del tabulador de pagos"
            onClose={() => setEditor(null)}
            footer={(
              <>
                <button type="button" className={styles.btn} onClick={() => setEditor(null)}>Cancelar</button>
                <button type="button" className={styles.btnPrimary} onClick={guardar} disabled={guardando}>
                  {guardando ? 'Guardando...' : 'Guardar rango'}
                </button>
              </>
            )}
          >
            <div className={styles.formTabulador}>
              <label className={`${styles.field} ${styles.campoAncho}`}>
                <span className={styles.label}>Disciplina</span>
                <select className={styles.input} value={editor.form.discipline} onChange={(event) => cambiar('discipline', event.target.value)} autoFocus>
                  {DISCIPLINAS.map((opcion) => <option key={opcion.value} value={opcion.value}>{opcion.label}</option>)}
                </select>
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Mínimo de asistentes</span>
                <input className={styles.input} type="number" min="0" inputMode="numeric" value={editor.form.minAttendees} onChange={(event) => cambiar('minAttendees', event.target.value)} />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Máximo de asistentes</span>
                <input className={styles.input} type="number" min="0" inputMode="numeric" value={editor.form.maxAttendees} onChange={(event) => cambiar('maxAttendees', event.target.value)} />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Pago por clase (MXN)</span>
                <input className={styles.input} type="number" min="0" step="0.01" inputMode="decimal" value={editor.form.payMxn} onChange={(event) => cambiar('payMxn', event.target.value)} />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Estado</span>
                <select className={styles.input} value={editor.form.isActive ? 'active' : 'inactive'} onChange={(event) => cambiar('isActive', event.target.value === 'active')}>
                  <option value="active">Activo</option>
                  <option value="inactive">Inactivo</option>
                </select>
              </label>
            </div>
          </PosEntityModal>
        </div>,
        document.body,
      )}
    </div>
  )
}
