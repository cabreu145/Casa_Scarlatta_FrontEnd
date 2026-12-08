import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { CalendarDays, ChevronLeft, ChevronRight, Flower2, ReceiptText, TableProperties, UserRound } from 'lucide-react'
import adminStyles from '@/pages/admin/AdminPanel.module.css'
import PosEntityModal from '@/pages/admin/components/PosEntityModal'
import PestanasGrandes, { PanelPestana } from '@/components/ui/PestanasGrandes'
import TourGuiado from '@/components/ui/TourGuiado'
import { tourYaVisto } from '@/components/ui/tourStorage'
import { useAuth } from '@/context/AuthContext'
import { hasPermission } from '@/auth/permissions'
import { cancelTeamPayment, createTeamPayment, getTeamPeriod, listTeamPayments } from '@/services/teamApiService'
import {
  dinero,
  etiquetaQuincena,
  quincenaAnterior,
  quincenaDe,
  quincenaPagable,
  quincenaSiguiente,
  resumenPago,
  toIsoDate,
} from './pagoEquipoUtils'
import TabuladorPagos from './TabuladorPagos'
import styles from './PagoEquipo.module.css'

const TOUR_KEY = 'tour-pago-equipo-v1'

const TOUR_STEPS = [
  { target: 'equipo-pestanas', title: 'Coaches, staff e historial', text: 'Coaches cobran por sus clases (según el tabulador). El staff cobra un sueldo quincenal que escribes al pagar.' },
  { target: 'equipo-quincena', title: 'Elige la quincena', text: 'Los pagos son del 1 al 15 y del 16 a fin de mes. Muévete con las flechas.' },
  { target: 'equipo-resumen', title: 'Resumen', text: 'El total de la quincena, cuánto ya pagaste y cuánto falta.' },
  { target: 'equipo-tarjetas', title: 'Pagar a una persona', text: 'Cada tarjeta muestra el monto y su estado. «Pagar» abre la confirmación; puedes agregar un ajuste con motivo.' },
  { target: 'equipo-tab-historial', title: 'Si te equivocas', text: 'Cancela el pago con un motivo y vuelve a registrarlo. El gasto administrativo se cancela solo.' },
]

function hoyIso() {
  return toIsoDate(new Date())
}

function iniciales(nombre) {
  return String(nombre ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0]?.toUpperCase())
    .join('') || '?'
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
}

function StatusPill({ payment, empty }) {
  if (payment && !payment.isCancelled) return <span className={`${styles.pill} ${styles.pillPaid}`}>Pagado {formatDate(payment.paidOn)}</span>
  if (empty) return <span className={`${styles.pill} ${styles.pillEmpty}`}>Sin clases</span>
  return <span className={`${styles.pill} ${styles.pillPending}`}>Pendiente</span>
}

const COLORES_AVATAR = ['#8B2D3A', '#2563eb', '#7c3aed', '#0f766e', '#c2410c', '#be185d', '#4d7c0f', '#0369a1']

function colorDe(nombre) {
  const texto = String(nombre ?? '')
  let suma = 0
  for (let i = 0; i < texto.length; i += 1) suma = (suma * 31 + texto.charCodeAt(i)) % 9973
  return COLORES_AVATAR[suma % COLORES_AVATAR.length]
}

function Avatar({ name, url }) {
  // Si la foto no carga (URL vieja o rota) se muestran las iniciales.
  const [fallo, setFallo] = useState(false)
  if (url && !fallo) return <img className={styles.avatar} src={url} alt="" onError={() => setFallo(true)} />
  return <span className={styles.avatar} style={{ background: colorDe(name) }} aria-hidden="true">{iniciales(name)}</span>
}

// Barra que reparte asistentes pagados (azul) y cortesías (morado) de un coach.
function BarraAsistencia({ pagados, cortesias }) {
  const total = Number(pagados || 0) + Number(cortesias || 0)
  return (
    <div className={styles.barraReparto} aria-hidden="true">
      {total > 0 && (
        <>
          <span className={styles.barra_asistentes} style={{ width: `${(Number(pagados || 0) / total) * 100}%` }} />
          <span className={styles.barra_cortesias} style={{ width: `${(Number(cortesias || 0) / total) * 100}%` }} />
        </>
      )}
    </div>
  )
}

const ESTADO_TEXTO = { pagado: 'Pagado', pendiente: 'Por pagar', sin: 'Sin clases' }

function pagadoVigente(payment) {
  return Boolean(payment && !payment.isCancelled)
}

// Orden de las tarjetas: primero a quien falta pagar, luego los pagados y al final quien no dio clases.
function ordenCoach(row) {
  if (pagadoVigente(row.payment)) return 1
  return row.classesCount > 0 && row.classesPayMxn > 0 ? 0 : 2
}

// Resumen de la quincena (como Barberclub): monto grande, barra de avance, pagado/falta, nota y desglose.
function ResumenQuincena({ etiqueta, monto, avance, pagado, falta, nota, desglose }) {
  return (
    <section className={styles.hero} aria-label="Resumen de la quincena" data-tour="equipo-resumen">
      <div className={styles.heroPrincipal}>
        <span className={styles.heroEtiqueta}>{etiqueta}</span>
        <strong className={styles.heroMonto}>{dinero(monto)}</strong>
        <div className={styles.avance} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={avance} aria-label="Avance de pagos">
          <span style={{ width: `${avance}%` }} />
        </div>
        <div className={styles.avanceTexto}>
          <span><i className={styles.puntoPagado} aria-hidden="true" />{pagado}</span>
          {falta && <span><i className={styles.puntoFalta} aria-hidden="true" />{falta}</span>}
        </div>
        <p className={styles.heroNota}>{nota}</p>
      </div>
      <dl className={styles.heroDesglose}>
        {desglose.map((d) => (
          <div key={d.clave + d.etiqueta}><dt><i className={styles[`punto_${d.clave}`]} aria-hidden="true" />{d.etiqueta}</dt><dd>{d.valor}</dd></div>
        ))}
      </dl>
    </section>
  )
}

export default function PagoEquipoSection({ isActive = true }) {
  const queryClient = useQueryClient()
  const { usuario } = useAuth()
  const puedeVerTabulador = hasPermission(usuario, 'pay_table.read')
  const puedeEditarTabulador = hasPermission(usuario, 'pay_table.manage')
  const [periodo, setPeriodo] = useState(() => quincenaAnterior(quincenaDe(new Date())))
  const [tab, setTab] = useState('coaches')
  const [payTarget, setPayTarget] = useState(null)
  const [payForm, setPayForm] = useState({ salary: '', adjustment: '', adjustmentReason: '', paymentMethod: 'transfer', paidOn: hoyIso() })
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelReason, setCancelReason] = useState('')
  const [detailCoach, setDetailCoach] = useState(null)
  const [tourOpen, setTourOpen] = useState(false)
  const [historyPage, setHistoryPage] = useState(1)

  // La primera vez que se entra a la sección se muestra el tutorial (ajuste de estado durante el render).
  const [tourRevisado, setTourRevisado] = useState(false)
  if (isActive && !tourRevisado) {
    setTourRevisado(true)
    if (!tourYaVisto(TOUR_KEY)) setTourOpen(true)
  }

  const periodQuery = useQuery({
    queryKey: ['teamPayments', 'period', periodo.from, periodo.to],
    queryFn: () => getTeamPeriod(periodo),
    enabled: isActive,
    staleTime: 15_000,
  })

  const historyQuery = useQuery({
    queryKey: ['teamPayments', 'history', historyPage],
    queryFn: () => listTeamPayments({ page: historyPage, pageSize: 20 }),
    enabled: isActive && tab === 'historial',
    placeholderData: (previous) => previous,
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['teamPayments'] })
    queryClient.invalidateQueries({ queryKey: ['expenses'] })
    queryClient.invalidateQueries({ queryKey: ['finance'] })
  }

  const payMutation = useMutation({ mutationFn: createTeamPayment, onSuccess: invalidate })
  const cancelMutation = useMutation({ mutationFn: ({ id, reason }) => cancelTeamPayment(id, reason), onSuccess: invalidate })

  const data = periodQuery.data
  const hoy = hoyIso()
  const pagable = data ? data.payable : quincenaPagable(periodo, hoy)
  const esQuincenaActual = quincenaDe(new Date()).from === periodo.from

  const coachesPendientes = useMemo(
    () => (data?.coaches ?? []).filter((row) => !row.payment && row.classesPayMxn > 0).length,
    [data],
  )
  const recepcionPendiente = useMemo(() => (data?.reception ?? []).filter((row) => !row.payment).length, [data])

  const abrirPago = (target) => {
    if (!pagable) {
      toast.error(`Esta quincena termina el ${formatDate(periodo.to)}. Podrás pagarla desde ese día.`)
      return
    }
    setPayTarget(target)
    setPayForm({
      salary: target.kind === 'reception' && target.row.lastSalaryMxn ? String(target.row.lastSalaryMxn) : '',
      adjustment: '',
      adjustmentReason: '',
      paymentMethod: 'transfer',
      paidOn: hoy,
    })
  }

  const resumen = payTarget
    ? resumenPago({
        kind: payTarget.kind,
        classesPayMxn: payTarget.row.classesPayMxn,
        salary: payForm.salary,
        adjustment: payForm.adjustment,
        adjustmentReason: payForm.adjustmentReason,
      })
    : null

  const confirmarPago = async () => {
    if (!payTarget || !resumen) return
    if (resumen.error) {
      toast.error(resumen.error)
      return
    }
    if (payForm.paidOn > hoy) {
      toast.error('La fecha de pago no puede ser futura.')
      return
    }
    try {
      const payment = await payMutation.mutateAsync({
        kind: payTarget.kind,
        periodFrom: periodo.from,
        periodTo: periodo.to,
        coachId: payTarget.kind === 'coach' ? payTarget.row.coachId : undefined,
        userId: payTarget.kind === 'reception' ? payTarget.row.userId : undefined,
        expectedClassesPayMxn: payTarget.kind === 'coach' ? payTarget.row.classesPayMxn : undefined,
        salaryMxn: payTarget.kind === 'reception' ? resumen.base : undefined,
        adjustmentMxn: resumen.adjustment,
        adjustmentReason: payForm.adjustmentReason,
        paymentMethod: payForm.paymentMethod,
        paidOn: payForm.paidOn,
      })
      toast.success(`Pago registrado: ${payment?.personName ?? payTarget.row.name} · ${dinero(payment?.totalMxn ?? resumen.total)}`)
      setPayTarget(null)
    } catch (error) {
      toast.error(error?.message || 'No se pudo registrar el pago. Intenta de nuevo.')
      if (error?.code === 'TEAM_PAYMENT_AMOUNT_CHANGED' || error?.code === 'TEAM_PAYMENT_ALREADY_PAID') {
        invalidate()
        setPayTarget(null)
      }
    }
  }

  const confirmarCancelacion = async () => {
    if (!cancelTarget) return
    if (cancelReason.trim().length < 3) {
      toast.error('Escribe por qué cancelas el pago.')
      return
    }
    try {
      await cancelMutation.mutateAsync({ id: cancelTarget.id, reason: cancelReason })
      toast.success('Pago cancelado. También se canceló su gasto administrativo.')
      setCancelTarget(null)
      setCancelReason('')
    } catch (error) {
      toast.error(error?.message || 'No se pudo cancelar el pago. Intenta de nuevo.')
    }
  }

  const coachesConPago = (data?.coaches ?? []).filter((row) => row.classesPayMxn > 0 || pagadoVigente(row.payment))
  const coachesPagados = coachesConPago.filter((row) => pagadoVigente(row.payment))
  const coachesPorPagar = coachesConPago.filter((row) => !pagadoVigente(row.payment))
  const montoPagadoCoaches = coachesPagados.reduce((s, row) => s + Number(row.payment.totalMxn || 0), 0)
  const montoPorPagarCoaches = coachesPorPagar.reduce((s, row) => s + Number(row.classesPayMxn || 0), 0)
  const totalCoaches = montoPagadoCoaches + montoPorPagarCoaches
  const clasesQuincena = (data?.coaches ?? []).reduce((s, row) => s + Number(row.classesCount || 0), 0)

  const staff = data?.reception ?? []
  const staffPagados = staff.filter((row) => pagadoVigente(row.payment))
  const sumaStaff = (campo) => staffPagados.reduce((s, row) => s + Number(row.payment[campo] || 0), 0)

  const tabs = [
    { id: 'coaches', icon: <Flower2 size={22} />, label: 'Coaches', description: 'Pago por clases según el tabulador', badge: coachesPendientes || undefined, tourId: 'equipo-tab-coaches' },
    { id: 'recepcion', icon: <UserRound size={22} />, label: 'Staff', description: 'Sueldo quincenal, sin comisiones', badge: recepcionPendiente || undefined, tourId: 'equipo-tab-recepcion' },
    { id: 'historial', icon: <ReceiptText size={22} />, label: 'Historial', description: 'Pagos registrados y cancelados', tourId: 'equipo-tab-historial' },
    ...(puedeVerTabulador ? [{ id: 'tabulador', icon: <TableProperties size={22} />, label: 'Tabulador', description: 'Pago por clase según asistentes', tourId: 'equipo-tab-tabulador' }] : []),
  ]

  return (
    <div className={styles.wrap}>
      <div className={styles.topRow}>
        <p className={styles.muted} style={{ margin: 0, minWidth: 0 }}>
          Cada pago se guarda como gasto administrativo: no sale de la caja ni cambia el corte.
        </p>
        <button type="button" className={styles.btn} onClick={() => setTourOpen(true)}>¿Cómo funciona?</button>
      </div>

      <div data-tour="equipo-pestanas">
        <PestanasGrandes tabs={tabs} value={tab} onChange={setTab} ariaLabel="A quién pagar" idPrefix="pago-equipo" />
      </div>

      {tab !== 'tabulador' && (
      <div className={styles.semana} role="group" aria-label="Quincena a pagar" data-tour="equipo-quincena">
        <button type="button" className={styles.flecha} aria-label="Quincena anterior" onClick={() => setPeriodo((actual) => quincenaAnterior(actual))}>
          <ChevronLeft size={20} />
        </button>
        <div className={styles.semanaTexto}>
          <span className={styles.semanaIcono} aria-hidden="true"><CalendarDays size={18} /></span>
          <div className={styles.semanaEtiqueta}>
            <strong aria-live="polite">Quincena del {etiquetaQuincena(periodo)}</strong>
            {esQuincenaActual ? (
              <span className={styles.chipActual}>Quincena actual</span>
            ) : (
              <button type="button" className={styles.chipVolver} onClick={() => setPeriodo(quincenaDe(new Date()))}>
                {periodo.to < hoy ? 'Quincena pasada' : 'Quincena próxima'} · Ir a la actual
              </button>
            )}
          </div>
        </div>
        <button type="button" className={styles.flecha} aria-label="Quincena siguiente" onClick={() => setPeriodo((actual) => quincenaSiguiente(actual))}>
          <ChevronRight size={20} />
        </button>
      </div>
      )}

      {!pagable && tab !== 'historial' && tab !== 'tabulador' && (
        <div className={styles.notice}>
          Esta quincena todavía no termina. Puedes revisar los montos, pero podrás pagar desde el {formatDate(periodo.to)}.
        </div>
      )}
      {periodQuery.error && tab !== 'historial' && tab !== 'tabulador' && (
        <div className={styles.error} role="alert">
          No se pudo cargar la quincena. Revisa tu conexión e intenta de nuevo.{' '}
          <button type="button" className={styles.btn} onClick={() => periodQuery.refetch()}>Reintentar</button>
        </div>
      )}

      {periodQuery.isLoading && tab !== 'historial' && tab !== 'tabulador' && <div className={styles.muted}>Cargando quincena...</div>}

      <PanelPestana id="coaches" idPrefix="pago-equipo" active={tab === 'coaches'}>
        <div className={styles.wrap}>
          {data && (
            <ResumenQuincena
              etiqueta="Total de la quincena"
              monto={totalCoaches}
              avance={totalCoaches > 0 ? Math.round((montoPagadoCoaches / totalCoaches) * 100) : 0}
              pagado={`Pagado ${dinero(montoPagadoCoaches)}`}
              falta={montoPorPagarCoaches > 0 ? `Falta ${dinero(montoPorPagarCoaches)}` : null}
              nota={coachesConPago.length === 0 ? 'Ningún coach tiene pago pendiente en esta quincena.'
                : coachesPorPagar.length === 0 ? `Listo: ${coachesPagados.length === 1 ? 'el coach ya está pagado' : `los ${coachesPagados.length} coaches ya están pagados`}.`
                  : `${coachesPagados.length} de ${coachesConPago.length} coaches pagados · faltan ${coachesPorPagar.length}`}
              desglose={[
                { clave: 'clases', etiqueta: 'Pago por clases', valor: dinero(coachesConPago.reduce((s, row) => s + Number(pagadoVigente(row.payment) ? row.payment.classesPayMxn : row.classesPayMxn) || 0, 0)) },
                { clave: 'impartidas', etiqueta: 'Clases impartidas', valor: String(clasesQuincena) },
                { clave: 'asistentes', etiqueta: 'Asistentes pagados', valor: String((data?.coaches ?? []).reduce((s, row) => s + Number(row.attendanceCount || 0), 0)) },
                { clave: 'cortesias', etiqueta: 'Cortesías', valor: String((data?.coaches ?? []).reduce((s, row) => s + Number(row.courtesyCount || 0), 0)) },
                { clave: 'ajuste', etiqueta: 'Ajustes pagados', valor: dinero(coachesPagados.reduce((s, row) => s + Number(row.payment.adjustmentMxn || 0), 0)) },
              ]}
            />
          )}
          {data && data.coaches.length === 0 && <div className={styles.empty}>No hay coaches registrados.</div>}
          <ul className={styles.tarjetas} data-tour="equipo-tarjetas">
            {[...(data?.coaches ?? [])].sort((a, b) => ordenCoach(a) - ordenCoach(b)).map((row) => {
              const paid = pagadoVigente(row.payment)
              const sinClases = row.classesCount === 0
              const estado = paid ? 'pagado' : sinClases || row.classesPayMxn <= 0 ? 'sin' : 'pendiente'
              const bloqueo = row.missingRateClasses > 0
                ? `${row.missingRateClasses} clase(s) sin tarifa en el tabulador`
                : row.classesPayMxn <= 0 ? 'Sin monto por pagar' : ''
              return (
                <li key={row.coachId} className={`${styles.tarjeta} ${styles[`tarjeta_${estado}`]}`}>
                  <div className={styles.cabeza}>
                    <Avatar name={row.name} url={row.avatarUrl} />
                    <div className={styles.quien}>
                      <strong>{row.name}</strong>
                      <span>{row.classesCount} clase{row.classesCount === 1 ? '' : 's'} · {row.attendanceCount} asistente{row.attendanceCount === 1 ? '' : 's'} pagado{row.attendanceCount === 1 ? '' : 's'}</span>
                    </div>
                    <span className={`${styles.estado} ${styles[`estado_${estado}`]}`}>{ESTADO_TEXTO[estado]}</span>
                  </div>

                  <div className={styles.total}>
                    <span>{paid ? 'Se le pagó' : 'Le toca'}</span>
                    <strong>{dinero(paid ? row.payment.totalMxn : row.classesPayMxn)}</strong>
                  </div>

                  {estado === 'sin' ? (
                    <p className={styles.nota}>No dio clases con pago en esta quincena.</p>
                  ) : (
                    <div className={styles.reparto}>
                      <BarraAsistencia pagados={row.attendanceCount} cortesias={row.courtesyCount} />
                      <dl className={styles.leyenda}>
                        <div><dt><i className={styles.punto_clases} aria-hidden="true" />Clases ({paid ? row.payment.classesCount : row.classesCount})</dt><dd className={styles.verde}>{dinero(paid ? row.payment.classesPayMxn : row.classesPayMxn)}</dd></div>
                        <div><dt><i className={styles.punto_asistentes} aria-hidden="true" />Asistentes pagados</dt><dd>{row.attendanceCount}</dd></div>
                        <div><dt><i className={styles.punto_cortesias} aria-hidden="true" />Cortesías</dt><dd>{row.courtesyCount ?? 0}</dd></div>
                        {paid && Number(row.payment.adjustmentMxn) !== 0 && (
                          <div><dt><i className={styles.punto_ajuste} aria-hidden="true" />Ajuste</dt><dd>{dinero(row.payment.adjustmentMxn)}</dd></div>
                        )}
                      </dl>
                    </div>
                  )}

                  {paid && <p className={styles.nota}>Pagado · {formatDate(row.payment.paidOn)} · {row.payment.paymentMethodLabel}{Number(row.payment.adjustmentMxn) !== 0 && row.payment.adjustmentReason ? ` · ${row.payment.adjustmentReason}` : ''}</p>}
                  {!paid && bloqueo && !sinClases && <p className={styles.nota} style={{ color: '#fbbf24' }}>{bloqueo}</p>}

                  {!sinClases && (
                    <div className={styles.acciones}>
                      {paid ? (
                        <button type="button" className={styles.btnDanger} onClick={() => { setCancelTarget(row.payment); setCancelReason('') }}>Cancelar pago</button>
                      ) : estado === 'pendiente' && (
                        <button
                          type="button"
                          className={styles.btnPrimary}
                          disabled={Boolean(bloqueo)}
                          title={bloqueo || undefined}
                          onClick={() => abrirPago({ kind: 'coach', row })}
                        >
                          Pagar
                        </button>
                      )}
                      <button type="button" className={styles.verDetalle} onClick={() => setDetailCoach(row)}>Ver detalle</button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </PanelPestana>

      <PanelPestana id="recepcion" idPrefix="pago-equipo" active={tab === 'recepcion'}>
        <div className={styles.wrap}>
          {data && (
            <ResumenQuincena
              etiqueta="Pagado a staff en la quincena"
              monto={sumaStaff('totalMxn')}
              avance={staff.length ? Math.round((staffPagados.length / staff.length) * 100) : 0}
              pagado={`${staffPagados.length} pagado${staffPagados.length === 1 ? '' : 's'}`}
              falta={staff.length - staffPagados.length ? `${staff.length - staffPagados.length} por pagar` : null}
              nota={staff.length === 0 ? 'No hay personas de staff activas.'
                : staffPagados.length === staff.length ? 'Listo: todo el staff está pagado.' : 'El sueldo de cada persona se escribe al pagar.'}
              desglose={[
                { clave: 'clases', etiqueta: 'Sueldos pagados', valor: dinero(sumaStaff('salaryMxn')) },
                { clave: 'ajuste', etiqueta: 'Ajustes', valor: dinero(sumaStaff('adjustmentMxn')) },
              ]}
            />
          )}
          {data && staff.length === 0 && (
            <div className={styles.empty}>No hay personas con rol de recepción activas. Asígnalo en Usuarios.</div>
          )}
          <ul className={styles.tarjetas}>
            {staff.map((row) => {
              const paid = pagadoVigente(row.payment)
              const estado = paid ? 'pagado' : 'pendiente'
              return (
                <li key={row.userId} className={`${styles.tarjeta} ${styles[`tarjeta_${estado}`]}`}>
                  <div className={styles.cabeza}>
                    <Avatar name={row.name} />
                    <div className={styles.quien}>
                      <strong>{row.name}</strong>
                      <span>{row.email}</span>
                    </div>
                    <span className={`${styles.estado} ${styles[`estado_${estado}`]}`}>{ESTADO_TEXTO[estado]}</span>
                  </div>

                  <div className={styles.total}>
                    <span>{paid ? 'Se le pagó' : 'Sueldo quincenal'}</span>
                    <strong>{paid ? dinero(row.payment.totalMxn) : row.lastSalaryMxn !== null && row.lastSalaryMxn !== undefined ? dinero(row.lastSalaryMxn) : 'Se escribe al pagar'}</strong>
                  </div>

                  {paid ? (
                    <>
                      <dl className={styles.leyenda}>
                        <div><dt><i className={styles.punto_clases} aria-hidden="true" />Sueldo</dt><dd>{dinero(row.payment.salaryMxn)}</dd></div>
                        {Number(row.payment.adjustmentMxn) !== 0 && (
                          <div><dt><i className={styles.punto_ajuste} aria-hidden="true" />Ajuste</dt><dd>{dinero(row.payment.adjustmentMxn)}</dd></div>
                        )}
                      </dl>
                      <p className={styles.nota}>Pagado · {formatDate(row.payment.paidOn)} · {row.payment.paymentMethodLabel}</p>
                    </>
                  ) : (
                    <p className={styles.nota}>
                      {row.lastSalaryMxn !== null && row.lastSalaryMxn !== undefined ? 'Último sueldo pagado; puedes cambiarlo al pagar.' : 'Aún no tiene pagos registrados.'}
                    </p>
                  )}

                  <div className={styles.acciones}>
                    {paid ? (
                      <button type="button" className={styles.btnDanger} onClick={() => { setCancelTarget(row.payment); setCancelReason('') }}>Cancelar pago</button>
                    ) : (
                      <button type="button" className={styles.btnPrimary} onClick={() => abrirPago({ kind: 'reception', row })}>Pagar sueldo</button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </PanelPestana>

      <PanelPestana id="historial" idPrefix="pago-equipo" active={tab === 'historial'}>
        {historyQuery.isLoading && <div className={styles.muted}>Cargando historial...</div>}
        {historyQuery.error && <div className={styles.error} role="alert">{historyQuery.error.message}</div>}
        {historyQuery.data && historyQuery.data.items.length === 0 && <div className={styles.empty}>Todavía no hay pagos registrados.</div>}
        <div style={{ display: 'grid', gap: 8 }}>
          {(historyQuery.data?.items ?? []).map((payment) => (
            <div key={payment.id} className={styles.historyItem} style={{ opacity: payment.isCancelled ? 0.65 : 1 }}>
              <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                <div className={styles.name}>{payment.personName} · {payment.kind === 'coach' ? 'Coach' : 'Staff'}</div>
                <div className={styles.muted}>
                  Quincena {payment.periodLabel} · {payment.paymentMethodLabel} · pagado {formatDate(payment.paidOn)}
                  {payment.createdByName ? ` por ${payment.createdByName}` : ''}
                </div>
                {payment.isCancelled && <div className={styles.muted}>Cancelado: {payment.cancelReason}</div>}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <strong>{dinero(payment.totalMxn)}</strong>
                {payment.isCancelled
                  ? <span className={`${styles.pill} ${styles.pillCancelled}`}>Cancelado</span>
                  : <span className={`${styles.pill} ${styles.pillPaid}`}>Pagado</span>}
              </div>
            </div>
          ))}
        </div>
        {historyQuery.data && historyQuery.data.total > 20 && (
          <div className={styles.actions} style={{ marginTop: 10 }}>
            <button type="button" className={styles.btn} disabled={historyPage <= 1} onClick={() => setHistoryPage((page) => Math.max(1, page - 1))}>Anterior</button>
            <button
              type="button"
              className={styles.btn}
              disabled={historyPage * 20 >= historyQuery.data.total}
              onClick={() => setHistoryPage((page) => page + 1)}
            >
              Siguiente
            </button>
          </div>
        )}
      </PanelPestana>

      {puedeVerTabulador && (
        <PanelPestana id="tabulador" idPrefix="pago-equipo" active={tab === 'tabulador'}>
          <TabuladorPagos canManage={puedeEditarTabulador} />
        </PanelPestana>
      )}

      {payTarget && resumen && createPortal(
        <div className={`${adminStyles.modalOverlay} ${adminStyles.open}`}>
          <PosEntityModal
            title={payTarget.kind === 'coach' ? 'Pagar a coach' : 'Pagar sueldo de staff'}
            ariaLabel="Confirmar pago al equipo"
            onClose={() => setPayTarget(null)}
            footer={(
              <>
                <button type="button" className={styles.btn} onClick={() => setPayTarget(null)}>Cancelar</button>
                <button type="button" className={styles.btnPrimary} onClick={confirmarPago} disabled={payMutation.isPending || Boolean(resumen.error)}>
                  {payMutation.isPending ? 'Guardando...' : `Confirmar pago de ${dinero(resumen.total)}`}
                </button>
              </>
            )}
          >
            <div style={{ display: 'grid', gap: 14 }}>
              <div className={styles.person}>
                <Avatar name={payTarget.row.name} url={payTarget.row.avatarUrl} />
                <div style={{ minWidth: 0 }}>
                  <div className={styles.name}>{payTarget.row.name}</div>
                  <div className={styles.muted}>Quincena del {etiquetaQuincena(periodo)}</div>
                </div>
              </div>

              {payTarget.kind === 'reception' && (
                <label className={styles.field}>
                  <span className={styles.label}>Sueldo de la quincena (MXN)</span>
                  <input
                    className={styles.input}
                    inputMode="decimal"
                    value={payForm.salary}
                    onChange={(event) => setPayForm((form) => ({ ...form, salary: event.target.value }))}
                    placeholder="4,000"
                    autoFocus
                  />
                </label>
              )}

              <label className={styles.field}>
                <span className={styles.label}>Ajuste (opcional, usa - para descontar)</span>
                <input
                  className={styles.input}
                  inputMode="decimal"
                  value={payForm.adjustment}
                  onChange={(event) => setPayForm((form) => ({ ...form, adjustment: event.target.value }))}
                  placeholder="0"
                />
              </label>
              {String(payForm.adjustment).trim() && String(payForm.adjustment).trim() !== '0' && (
                <label className={styles.field}>
                  <span className={styles.label}>Motivo del ajuste</span>
                  <input
                    className={styles.input}
                    value={payForm.adjustmentReason}
                    maxLength={500}
                    onChange={(event) => setPayForm((form) => ({ ...form, adjustmentReason: event.target.value }))}
                    placeholder="Bono, descuento por falta, etc."
                  />
                </label>
              )}

              <div className={styles.field}>
                <span className={styles.label}>Forma de pago</span>
                <div className={styles.methods} role="radiogroup" aria-label="Forma de pago">
                  {[{ id: 'transfer', label: 'Transferencia' }, { id: 'cash', label: 'Efectivo' }].map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      role="radio"
                      aria-checked={payForm.paymentMethod === method.id}
                      className={`${styles.method}${payForm.paymentMethod === method.id ? ` ${styles.methodActive}` : ''}`}
                      onClick={() => setPayForm((form) => ({ ...form, paymentMethod: method.id }))}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
                {payForm.paymentMethod === 'cash' && (
                  <span className={styles.muted}>Aunque sea en efectivo, este pago no sale de la caja del turno.</span>
                )}
              </div>

              <label className={styles.field}>
                <span className={styles.label}>Fecha de pago</span>
                <input
                  className={styles.input}
                  type="date"
                  max={hoy}
                  value={payForm.paidOn}
                  onChange={(event) => setPayForm((form) => ({ ...form, paidOn: event.target.value }))}
                />
              </label>

              <div className={styles.breakdown}>
                <div className={styles.row}>
                  <span>{payTarget.kind === 'coach' ? `Clases (${payTarget.row.classesCount})` : 'Sueldo'}</span>
                  <span>{dinero(resumen.base)}</span>
                </div>
                {resumen.adjustment !== 0 && (
                  <div className={styles.row}><span>Ajuste</span><span>{dinero(resumen.adjustment)}</span></div>
                )}
                <div className={`${styles.row} ${styles.rowTotal}`}><span>Total</span><span>{dinero(resumen.total)}</span></div>
              </div>
              {resumen.error && <div className={styles.error} role="alert">{resumen.error}</div>}
            </div>
          </PosEntityModal>
        </div>,
        document.body,
      )}

      {cancelTarget && createPortal(
        <div className={`${adminStyles.modalOverlay} ${adminStyles.open}`}>
          <PosEntityModal
            title="Cancelar pago"
            ariaLabel="Cancelar pago al equipo"
            onClose={() => setCancelTarget(null)}
            footer={(
              <>
                <button type="button" className={styles.btn} onClick={() => setCancelTarget(null)}>Cerrar</button>
                <button type="button" className={styles.btnDanger} onClick={confirmarCancelacion} disabled={cancelMutation.isPending}>
                  {cancelMutation.isPending ? 'Cancelando...' : 'Cancelar pago'}
                </button>
              </>
            )}
          >
            <div style={{ display: 'grid', gap: 12 }}>
              <div className={styles.muted}>
                Pago a {cancelTarget.personName} por {dinero(cancelTarget.totalMxn)} (quincena {cancelTarget.periodLabel}).
                Se cancela también su gasto administrativo y podrás registrarlo de nuevo.
              </div>
              <label className={styles.field}>
                <span className={styles.label}>Motivo de cancelación</span>
                <input
                  className={styles.input}
                  value={cancelReason}
                  maxLength={500}
                  onChange={(event) => setCancelReason(event.target.value)}
                  placeholder="Monto equivocado"
                  autoFocus
                />
              </label>
            </div>
          </PosEntityModal>
        </div>,
        document.body,
      )}

      {detailCoach && createPortal(
        <div
          className={`${adminStyles.modalOverlay} ${adminStyles.open}`}
          onClick={(event) => { if (event.target === event.currentTarget) setDetailCoach(null) }}
        >
          <PosEntityModal title={`Clases de ${detailCoach.name}`} ariaLabel="Detalle de clases" onClose={() => setDetailCoach(null)} size="lg" className={styles.modalDetalle}>
            <p className={styles.muted} style={{ margin: '0 0 12px' }}>Quincena del {etiquetaQuincena(periodo)}</p>
            <div className={styles.detalleTiles}>
              <div className={`${styles.detalleTile} ${styles.tonoRosa}`}><span>Clases</span><strong>{detailCoach.classesCount}</strong></div>
              <div className={`${styles.detalleTile} ${styles.tonoAzul}`}><span>Asistentes pagados</span><strong>{detailCoach.attendanceCount}</strong></div>
              <div className={`${styles.detalleTile} ${styles.tonoMorado}`}><span>Cortesías</span><strong>{detailCoach.courtesyCount ?? 0}</strong></div>
              <div className={`${styles.detalleTile} ${styles.tonoVerde}`}><span>Total a pagar</span><strong>{dinero(detailCoach.classesPayMxn)}</strong></div>
            </div>
            {detailCoach.missingRateClasses > 0 && (
              <p className={styles.notice} style={{ margin: '12px 0 0' }}>
                {detailCoach.missingRateClasses} clase(s) sin tarifa: agrega el rango de asistentes en el tabulador para poder pagar.
              </p>
            )}
            <div className={styles.tablaScroll}>
              <table className={styles.tablaDetalle}>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Hora</th>
                    <th>Clase</th>
                    <th>Disciplina</th>
                    <th className={styles.num}>Total cupos</th>
                    <th className={styles.num}>Cortesía</th>
                    <th className={styles.num}>Asistentes reales</th>
                    <th className={styles.num}>Pago</th>
                    <th>Estatus</th>
                  </tr>
                </thead>
                <tbody>
                  {detailCoach.details.map((detail) => {
                    const sinTarifa = detail.payStatus === 'missing_rate'
                    return (
                      <tr key={detail.occurrenceId}>
                        <td className={styles.nowrap}>{formatDate(detail.date)}</td>
                        <td className={styles.nowrap}>{detail.startTime || '—'}</td>
                        <td>{detail.className || 'Clase'}</td>
                        <td className={styles.capital}>{detail.discipline || '—'}</td>
                        <td className={styles.num}>{Number(detail.attendanceCount || 0) + Number(detail.courtesyCount || 0)}</td>
                        <td className={`${styles.num} ${detail.courtesyCount ? styles.morado : styles.apagado}`}>{detail.courtesyCount || 0}</td>
                        <td className={`${styles.num} ${styles.azul}`}>{detail.attendanceCount || 0}</td>
                        <td className={`${styles.num} ${sinTarifa ? styles.ambar : styles.verde}`}>{sinTarifa ? '—' : dinero(detail.payMxn)}</td>
                        <td>
                          <span className={`${styles.estado} ${sinTarifa ? styles.estado_pendiente : styles.estado_pagado}`}>{sinTarifa ? 'Sin tarifa' : 'Calculado'}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4}>Total ({detailCoach.details.length} clase{detailCoach.details.length === 1 ? '' : 's'})</td>
                    <td className={styles.num}>{Number(detailCoach.attendanceCount || 0) + Number(detailCoach.courtesyCount || 0)}</td>
                    <td className={`${styles.num} ${styles.morado}`}>{detailCoach.courtesyCount ?? 0}</td>
                    <td className={`${styles.num} ${styles.azul}`}>{detailCoach.attendanceCount}</td>
                    <td className={`${styles.num} ${styles.verde}`}>{dinero(detailCoach.classesPayMxn)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </PosEntityModal>
        </div>,
        document.body,
      )}

      <TourGuiado steps={TOUR_STEPS} open={tourOpen && isActive} onClose={() => setTourOpen(false)} storageKey={TOUR_KEY} />
    </div>
  )
}
