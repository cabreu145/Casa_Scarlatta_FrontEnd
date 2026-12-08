import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Gift } from 'lucide-react'
import {
  buscarClientesCortesiaCoachApi,
  crearCortesiaCoachApi,
  getCortesiaCoachResumenApi,
} from '@/services/reservasApiService'
import styles from './CortesiaCoach.module.css'

/**
 * El coach da un lugar de cortesía en SU clase (por ejemplo, cuando el estudio está cerrado y no hay recepción).
 * Muestra cuántas le quedan en el mes; el límite lo pone el admin en Configuración.
 */
export default function CortesiaCoach({ occurrenceId, lugaresLibres = 0, titulo = 'Lugar de cortesía', mostrarResumen = true, onAsignada }) {
  const queryClient = useQueryClient()
  const [abierto, setAbierto] = useState(false)
  const [texto, setTexto] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [elegido, setElegido] = useState(null)

  // Espera 300 ms después de escribir para no buscar en cada tecla.
  useEffect(() => {
    const timer = window.setTimeout(() => setBusqueda(texto.trim()), 300)
    return () => window.clearTimeout(timer)
  }, [texto])

  const resumenQuery = useQuery({
    queryKey: ['cortesiaCoach', 'resumen'],
    queryFn: getCortesiaCoachResumenApi,
    staleTime: 30_000,
  })
  const clientesQuery = useQuery({
    queryKey: ['cortesiaCoach', 'clientes', busqueda],
    queryFn: () => buscarClientesCortesiaCoachApi(busqueda),
    enabled: abierto && busqueda.length >= 2,
    staleTime: 30_000,
  })
  const crear = useMutation({
    mutationFn: crearCortesiaCoachApi,
    onSuccess: () => {
      toast.success(`Cortesía asignada a ${elegido?.name ?? 'el cliente'}`)
      setAbierto(false)
      setTexto('')
      setElegido(null)
      queryClient.invalidateQueries({ queryKey: ['cortesiaCoach', 'resumen'] })
      queryClient.invalidateQueries({ queryKey: ['occurrenceRoster', occurrenceId] })
      onAsignada?.()
    },
    onError: (error) => {
      toast.error(error?.message || 'No se pudo asignar la cortesía. Intenta de nuevo.')
      queryClient.invalidateQueries({ queryKey: ['cortesiaCoach', 'resumen'] })
    },
  })

  const resumen = resumenQuery.data
  const sinCortesias = resumen && resumen.remaining <= 0
  const sinLugar = lugaresLibres <= 0

  return (
    <div className={styles.caja}>
      <div className={styles.encabezado}>
        <div>
          <div className={styles.titulo}><Gift size={16} aria-hidden="true" /> {titulo}</div>
          <div className={styles.sub}>
            {!mostrarResumen
              ? `${lugaresLibres} ${lugaresLibres === 1 ? 'lugar libre' : 'lugares libres'}`
              : resumenQuery.isLoading
              ? 'Revisando tus cortesías del mes…'
              : resumenQuery.isError
                ? 'No se pudo revisar cuántas cortesías te quedan.'
                : `Te quedan ${resumen.remaining} de ${resumen.limit} este mes. No cuentan para tu pago.`}
          </div>
        </div>
        {!abierto && (
          <button
            type="button"
            className={styles.boton}
            onClick={() => setAbierto(true)}
            disabled={Boolean(sinCortesias) || sinLugar || resumenQuery.isError}
          >
            Dar cortesía
          </button>
        )}
      </div>

      {!abierto && sinLugar && <div className={styles.aviso}>La clase está llena: no hay lugar para una cortesía.</div>}
      {!abierto && sinCortesias && !sinLugar && (
        <div className={styles.aviso}>Ya usaste todas tus cortesías de este mes. Si necesitas otra, pídesela al administrador.</div>
      )}

      {abierto && (
        <div className={styles.form}>
          <label className={styles.label} htmlFor={`cortesia-buscar-${occurrenceId}`}>¿A quién se la das?</label>
          <input
            id={`cortesia-buscar-${occurrenceId}`}
            className={styles.input}
            value={texto}
            onChange={(event) => { setTexto(event.target.value); setElegido(null) }}
            placeholder="Escribe nombre, correo o teléfono"
            autoFocus
            autoComplete="off"
          />
          {busqueda.length >= 2 && (
            <div className={styles.lista} role="listbox" aria-label="Clientes encontrados">
              {clientesQuery.isLoading && <div className={styles.vacio}>Buscando…</div>}
              {clientesQuery.isError && <div className={styles.vacio}>No se pudo buscar. Intenta de nuevo.</div>}
              {clientesQuery.data?.length === 0 && <div className={styles.vacio}>No encontramos clientes con «{busqueda}».</div>}
              {(clientesQuery.data ?? []).map((cliente) => (
                <button
                  key={cliente.id}
                  type="button"
                  role="option"
                  aria-selected={elegido?.id === cliente.id}
                  className={`${styles.opcion} ${elegido?.id === cliente.id ? styles.opcionActiva : ''}`}
                  onClick={() => setElegido(cliente)}
                >
                  <strong>{cliente.name}</strong>
                  {cliente.phoneHint && <span>{cliente.phoneHint}</span>}
                </button>
              ))}
            </div>
          )}
          {busqueda.length < 2 && <div className={styles.ayuda}>Escribe al menos 2 letras.</div>}
          <div className={styles.acciones}>
            <button type="button" className={styles.botonSecundario} onClick={() => { setAbierto(false); setElegido(null); setTexto('') }}>
              Cancelar
            </button>
            <button
              type="button"
              className={styles.boton}
              disabled={!elegido || crear.isPending}
              onClick={() => crear.mutate({ occurrenceId, userId: elegido.id })}
            >
              {crear.isPending ? 'Asignando…' : elegido ? `Dar cortesía a ${elegido.name.split(' ')[0]}` : 'Elige un cliente'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
