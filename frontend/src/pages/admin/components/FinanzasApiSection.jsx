import { useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import * as XLSX from 'xlsx'
import toast from 'react-hot-toast'
import DateNavigator from '@/components/ui/DateNavigator'
import {
  useCreateExpenseMutation,
  useDeleteExpenseMutation,
  useExpensesQuery,
  useFinanceCategoriesQuery,
  useFinanceDaySummaryQuery,
  useFinanceHistoricalQuery,
  useFinanceKpisQuery,
  useFinanceRecentSalesQuery,
  useTodayCashClosingQuery,
} from '@/hooks/useApiQueries'
import { exportFinanceCsv } from '@/services/financeApiService'
import { getSalesApi } from '@/services/posApiService'
import IngresosPorDia from '@/features/finanzas/IngresosPorDia'
import { chipsMetodos, filtrarPorMetodo } from '@/features/finanzas/finanzasUtils'
import { formatBusinessDateTime } from '@/utils/formatters'
import styles from '@/styles/dashboard.module.css'
import fin from './FinanzasApiSection.module.css'

const METODO_LABELS = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
  other: 'Otro',
}

const METODO_ICONS = {
  cash: '💵',
  card: '💳',
  transfer: '📱',
  other: '🧾',
}

const LIMITE_VENTAS_RANGO = 500

const DEFAULT_KPIS = {
  sales: { count: 0, subtotalMxn: 0, taxMxn: 0, totalMxn: 0 },
  expenses: { count: 0, totalMxn: 0 },
  net: { totalMxn: 0 },
  paymentMethods: { cashMxn: 0, cardMxn: 0, transferMxn: 0, otherMxn: 0 },
  cashClosing: { isClosed: false, lastClosingDate: null, todayClosingId: null },
  operations: { productsSold: 0, packagesSold: 0, activeClients: 0, reservationsCount: 0 },
}

function formatMeridaDate(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Merida' }).format(date)
}

function formatMoneyMx(value) {
  const amount = Number(value ?? 0)
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0)
}

function formatDateMx(value) {
  if (!value) return '—'
  const raw = String(value).trim()
  const date = raw.length === 10 ? new Date(`${raw}T12:00:00`) : new Date(raw)
  if (Number.isNaN(date.getTime())) return raw
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function formatDateTimeMx(value) {
  return formatBusinessDateTime(value)
}

function paymentMethodLabel(method) {
  const key = String(method ?? '').trim().toLowerCase()
  return METODO_LABELS[key] ?? (method ? String(method) : '—')
}

function getRangeLabel(rango, fechaEspecifica, fechaDesde, fechaHasta) {
  if (rango === 'fecha' && fechaEspecifica) return formatDateMx(fechaEspecifica)
  if (rango === 'rango' && fechaDesde && fechaHasta) {
    return `${formatDateMx(fechaDesde)} - ${formatDateMx(fechaHasta)}`
  }
  if (rango === 'semana') return 'Esta semana'
  if (rango === 'dia') return 'Hoy'
  if (rango === 'todos') return 'Todo'
  return 'Este mes'
}

function buildRange(rango, fechaEspecifica, fechaDesde, fechaHasta) {
  const hoy = formatMeridaDate(new Date())
  const monthStart = `${hoy.slice(0, 7)}-01`
  const weekStart = formatMeridaDate(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000))

  if (rango === 'fecha' && fechaEspecifica) {
    return { from: fechaEspecifica, to: fechaEspecifica, label: 'Fecha' }
  }
  if (rango === 'rango' && fechaDesde && fechaHasta) {
    return { from: fechaDesde, to: fechaHasta, label: 'Rango' }
  }
  if (rango === 'dia') return { from: hoy, to: hoy, label: 'Hoy' }
  if (rango === 'semana') return { from: weekStart, to: hoy, label: 'Semana' }
  return { from: monthStart, to: hoy, label: 'Mes' }
}

function exportarExcelLocal(rows, filename, sheetName) {
  if (!rows.length) {
    toast.error('Sin datos para exportar')
    return
  }
  const header = Object.keys(rows[0])
  const ws = XLSX.utils.json_to_sheet(rows, { header })
  ws['!cols'] = header.map((col) => ({
    wch: Math.min(Math.max(col.length, ...rows.map((row) => String(row[col] ?? '').length)) + 2, 40),
  }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName)
  XLSX.writeFile(wb, filename)
  toast.success('Excel exportado')
}

function Badge({ color = 'green', children }) {
  const cls = {
    green: styles.tagGreen,
    red: styles.tagRed,
    yellow: styles.tagYellow,
    blue: styles.tagBlue,
    pink: styles.tagPink,
  }[color] || styles.tagGreen
  return <span className={cls}>{children}</span>
}

/**
 * Tarjeta de indicador. Con `onClick` se vuelve un botón real (foco, Enter/Espacio,
 * efecto al pasar el mouse y la pista «Ver …»); sin destino es una tarjeta estática.
 */
function KpiCard({ label, valor, sub, icono, color = 'var(--text-primary)', active = false, onClick, accion }) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      {...(onClick ? { type: 'button', onClick, 'aria-pressed': active } : {})}
      className={onClick ? fin.kpiBoton : undefined}
      style={{
        background: 'var(--neutral-card)',
        border: `1px solid ${active ? '#7B1E22' : 'var(--neutral-border)'}`,
        borderRadius: 12,
        padding: '18px 20px',
        position: 'relative',
        display: 'block',
        width: '100%',
        textAlign: 'left',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>
          {label}
        </div>
        <div className={styles.kpiIcon}>{icono}</div>
      </div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(20px, 1.6vw + 12px, 28px)', color: color || 'var(--text-primary)', lineHeight: 1.1, marginBottom: 8, overflowWrap: 'anywhere' }}>
        {valor}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <span style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)' }}>{sub}</span>
        {onClick && accion && (
          <span className={fin.kpiAccion} aria-hidden="true">{accion} →</span>
        )}
      </div>
    </Tag>
  )
}

function PanelTitle({ title, sub, right }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
      <div>
        <div style={{ fontFamily: 'var(--font-heading)', fontSize: 14, color: 'var(--text-primary)', fontWeight: 600 }}>{title}</div>
        {sub ? <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{sub}</div> : null}
      </div>
      {right}
    </div>
  )
}

function EmptyState({ children }) {
  return (
    <div style={{
      textAlign: 'center',
      padding: '20px 0',
      color: 'rgba(255,255,255,0.35)',
      fontFamily: 'var(--font-body)',
      fontSize: 13,
    }}>
      {children}
    </div>
  )
}


function extractProductoFromSale(sale) {
  const raw = sale.raw ?? {}
  // Intentar obtener nombres de items del raw
  const rawItems = Array.isArray(raw.items) ? raw.items : []
  if (rawItems.length) {
    const names = rawItems
      .map((i) => i.name ?? i.nombre ?? i.display_name ?? i.displayName ?? i.description ?? '')
      .filter((n) => n && n !== 'Item')
    if (names.length) return names.join(', ')
  }
  // Fallback: campos de paquete o producto en el raw
  const pkg = raw.package_name ?? raw.packageName ?? raw.membership_name ?? raw.membershipName ?? ''
  if (pkg) return pkg
  const prod = raw.product_name ?? raw.productName ?? ''
  if (prod) return prod
  return '—'
}

function buildTransactionRows({ sales = [], expenses = [] }) {
  const salesRows = sales.map((sale) => ({
    id: `sale-${sale.folio ?? sale.id}`,
    fecha: sale.createdAt,
    concepto: sale.customerName || sale.customerEmail || 'Venta mostrador',
    producto: extractProductoFromSale(sale),
    tipo: 'venta',
    metodoPago: sale.paymentMethod,
    monto: Number(sale.totalMxn ?? 0),
  }))

  const expenseRows = expenses.map((expense) => ({
    id: `expense-${expense.id ?? expense.expenseId}`,
    fecha: expense.createdAt ?? expense.expenseDate ?? null,
    concepto: expense.description || expense.category,
    producto: expense.description || expense.category || '—',
    tipo: 'gasto',
    metodoPago: expense.paymentMethod,
    monto: -Math.abs(Number(expense.amountMxn ?? expense.amount ?? 0)),
  }))

  return [...salesRows, ...expenseRows].sort((a, b) => {
    const at = new Date(a.fecha ?? 0).getTime()
    const bt = new Date(b.fecha ?? 0).getTime()
    return bt - at
  })
}

function formatTxExport(rows = []) {
  return rows.map((row) => ({
    Fecha: formatDateTimeMx(row.fecha),
    Concepto: row.concepto,
    Producto: row.producto ?? '—',
    Tipo: row.tipo,
    Metodo: paymentMethodLabel(row.metodoPago),
    Monto: row.monto,
  }))
}

export default function FinanzasApiSection({ inPanel = false }) {
  const [rango, setRango] = useState('dia')
  const [fechaEspecifica, setFechaEspecifica] = useState(null)
  const [fechaDesde, setFechaDesde] = useState(null)
  const [fechaHasta, setFechaHasta] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [filtroActivo, setFiltroActivo] = useState(null)
  const [metodoFiltro, setMetodoFiltro] = useState(null) // G2: null = todos
  const [txExpandidas, setTxExpandidas] = useState(false)
  const [modalGasto, setModalGasto] = useState(false)
  const [exportMessage, setExportMessage] = useState('')
  const [exportingType, setExportingType] = useState(null)
  const [formGasto, setFormGasto] = useState({
    expenseDate: formatMeridaDate(new Date()),
    category: 'insumos',
    description: '',
    amountMxn: '',
    paymentMethod: 'cash',
    notes: '',
  })

  const dashboardRange = useMemo(
    () => buildRange(rango, fechaEspecifica, fechaDesde, fechaHasta),
    [rango, fechaEspecifica, fechaDesde, fechaHasta]
  )

  const kpisQuery = useFinanceKpisQuery({
    from: dashboardRange.from,
    to: dashboardRange.to,
    enabled: true,
  })
  const dayQuery = useFinanceDaySummaryQuery(dashboardRange.to, {
    enabled: dashboardRange.from === dashboardRange.to,
  })
  const categoriesQuery = useFinanceCategoriesQuery({
    from: dashboardRange.from,
    to: dashboardRange.to,
    enabled: true,
  })
  const recentSalesQuery = useFinanceRecentSalesQuery({
    limit: 10,
    enabled: true,
  })
  // La tabla de Transacciones usa las ventas del rango elegido (POS + pagos en línea, las mismas
  // fuentes que la tarjeta de Ingresos), no solo las 10 más recientes.
  const rangeSalesQuery = useFinanceRecentSalesQuery({
    limit: LIMITE_VENTAS_RANGO,
    from: dashboardRange.from,
    to: dashboardRange.to,
    enabled: true,
  })
  // G1: la gráfica siempre usa la serie por día, aunque el rango sea de un mes.
  const dailyHistoricalQuery = useFinanceHistoricalQuery({
    from: dashboardRange.from,
    to: dashboardRange.to,
    groupBy: 'day',
    enabled: true,
  })
  const todayClosingQuery = useTodayCashClosingQuery({ enabled: true })
  const expensesQuery = useExpensesQuery({
    page: 1,
    pageSize: 100,
    from: dashboardRange.from,
    to: dashboardRange.to,
    status: 'active',
    enabled: true,
  })
  const createExpenseMutation = useCreateExpenseMutation()
  const deleteExpenseMutation = useDeleteExpenseMutation()


  const kpis = kpisQuery.data ?? DEFAULT_KPIS
  const todayClosing = todayClosingQuery.data ?? {
    date: formatMeridaDate(new Date()),
    isClosed: false,
    salesCount: 0,
    subtotalMxn: 0,
    taxMxn: 0,
    totalMxn: 0,
    cashTotalMxn: 0,
    cardTotalMxn: 0,
    transferTotalMxn: 0,
    otherTotalMxn: 0,
    expensesTotalMxn: 0,
    netTotalMxn: 0,
  }
  const daySummary = dayQuery.data ?? { recentSales: [], recentExpenses: [] }
  const categories = categoriesQuery.data ?? { expenseCategories: [], productCategories: [] }
  const recentSales = recentSalesQuery.data ?? []
  const rangeSales = useMemo(() => rangeSalesQuery.data ?? [], [rangeSalesQuery.data])
  const ventasRecortadas = rangeSales.length >= LIMITE_VENTAS_RANGO
  const expensesItems = expensesQuery.data?.items ?? []
  const totalGastos = expensesQuery.data?.total ?? expensesItems.length
  const gastosRecortados = totalGastos > expensesItems.length
  const dayExpenses = daySummary.recentExpenses ?? []
  const recentExpenses = dayExpenses.length > 0 ? dayExpenses : expensesItems.slice(0, 5)
  const hasAnyError = Boolean(
    kpisQuery.error
    || todayClosingQuery.error
    || expensesQuery.error
    || recentSalesQuery.error
    || rangeSalesQuery.error
    || dailyHistoricalQuery.error
  )

  const txRows = useMemo(
    () => buildTransactionRows({ sales: rangeSales, expenses: expensesItems.length ? expensesItems : recentExpenses }),
    [rangeSales, expensesItems, recentExpenses]
  )

  const txSinMetodo = useMemo(() => {
    let rows = [...txRows]
    if (filtroActivo === 'ingresos') rows = rows.filter((row) => row.monto > 0)
    if (filtroActivo === 'gastos') rows = rows.filter((row) => row.monto < 0)
    if (busqueda.trim()) {
      const q = busqueda.trim().toLowerCase()
      rows = rows.filter((row) =>
        row.concepto?.toLowerCase().includes(q)
        || row.tipo?.toLowerCase().includes(q)
        || paymentMethodLabel(row.metodoPago).toLowerCase().includes(q)
      )
    }
    return rows
  }, [txRows, filtroActivo, busqueda])

  // G2: chips por método presentes en lo ya filtrado (ingresos/gastos + buscador), con su conteo.
  const metodoChips = useMemo(() => chipsMetodos(txSinMetodo), [txSinMetodo])
  const metodoActivo = metodoChips.some((chip) => chip.id === metodoFiltro) ? metodoFiltro : null
  const txFiltered = useMemo(() => filtrarPorMetodo(txSinMetodo, metodoActivo), [txSinMetodo, metodoActivo])
  const totalMetodo = txFiltered.reduce((acc, row) => acc + Number(row.monto ?? 0), 0)
  const hayFiltroTx = Boolean(filtroActivo || metodoActivo || busqueda.trim())

  const txVisible = txExpandidas ? txFiltered : txFiltered.slice(0, 5)
  const hayMasTx = txFiltered.length > 5

  const alertas = useMemo(() => {
    const lista = []
    if (Number(kpis.net.totalMxn) < 0) {
      lista.push({ tipo: 'danger', mensaje: `Utilidad negativa: ${formatMoneyMx(kpis.net.totalMxn)}` })
    }
    if (Number(kpis.sales.totalMxn) > 0 && Number(kpis.expenses.totalMxn) > Number(kpis.sales.totalMxn) * 0.8) {
      lista.push({ tipo: 'warning', mensaje: 'Los gastos superan el 80% de ingresos del rango.' })
    }
    if (todayClosing.isClosed) {
      lista.push({ tipo: 'info', mensaje: 'Corte de hoy ya está cerrado.' })
    }
    return lista
  }, [kpis, todayClosing.isClosed])

  const handleExportFinanceCsv = async (type) => {
    setExportingType(type)
    setExportMessage('Preparando descarga...')
    try {
      await exportFinanceCsv({
        from: dashboardRange.from,
        to: dashboardRange.to,
        type,
      })
      setExportMessage('Archivo CSV descargado.')
    } catch (error) {
      setExportMessage(error?.status === 401 || error?.status === 403
        ? 'Sin permisos para exportar.'
        : 'No se pudo exportar el archivo. Intenta nuevamente.')
    } finally {
      setExportingType(null)
    }
  }

  const handleExportVentasCsv = async () => {
    setExportingType('sales')
    setExportMessage('Preparando descarga...')
    try {
      const METODO_ES = { cash: 'Efectivo', card: 'Tarjeta de crédito', transfer: 'Transferencia', mercadoPago: 'Mercado Pago', mercadopago: 'Mercado Pago', other: 'Otro' }
      const STATUS_ES = { paid: 'Pagado', pending: 'Pendiente', cancelled: 'Cancelado', refunded: 'Reembolsado' }
      let allSales = []
      let page = 1
      const pageSize = 100
      while (true) {
        const result = await getSalesApi({ from: dashboardRange.from, to: dashboardRange.to, page, pageSize, status: 'paid' })
        const items = result?.items ?? result?.data ?? (Array.isArray(result) ? result : [])
        allSales = allSales.concat(items)
        const total = result?.total ?? result?.pagination?.total ?? null
        if (items.length < pageSize || (total !== null && allSales.length >= total)) break
        page++
      }
      const header = ['Folio', 'Estado', 'Cliente', 'Email', 'Método de pago', 'Subtotal', 'Impuesto', 'Total', 'Fecha'].join(',')
      const rows = allSales.map((s) => [
        s.folio ?? '',
        STATUS_ES[s.status] ?? s.status ?? '',
        `"${(s.customerName ?? '').replace(/"/g, '""')}"`,
        s.customerEmail ?? '',
        METODO_ES[s.paymentMethod] ?? s.paymentMethod ?? '',
        s.subtotalMxn ?? 0,
        s.taxMxn ?? 0,
        s.totalMxn ?? 0,
        s.createdAt ? new Date(s.createdAt).toLocaleString('es-MX', { timeZone: 'America/Merida' }) : '',
      ].join(','))
      const csv = [header, ...rows].join('\n')
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ventas-${dashboardRange.from}_${dashboardRange.to}.csv`
      a.click()
      URL.revokeObjectURL(url)
      setExportMessage('Archivo CSV descargado.')
    } catch {
      setExportMessage('No se pudo exportar el archivo. Intenta nuevamente.')
    } finally {
      setExportingType(null)
    }
  }

  const handleExportTransactionsCsv = () => {
    const rows = formatTxExport(txFiltered)
    if (!rows.length) { toast('Sin transacciones para exportar con estos filtros.', { icon: '📋' }); return }
    const headers = Object.keys(rows[0])
    const escape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`
    const csv = [headers.join(','), ...rows.map((row) => headers.map((h) => escape(row[h])).join(','))].join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `transacciones_${metodoActivo ?? 'todas'}_${dashboardRange.from}_${dashboardRange.to}.csv`
    a.click()
    URL.revokeObjectURL(url)
    toast.success(`CSV descargado (${rows.length} transacciones)`)
  }

  const handleExportTransactionsExcel = () => {
    exportarExcelLocal(
      formatTxExport(txFiltered),
      `finanzas_${dashboardRange.from}_${dashboardRange.to}.xlsx`,
      'Finanzas'
    )
  }

  const handleCreateExpense = async () => {
    try {
      await createExpenseMutation.mutateAsync(formGasto)
      toast.success('Gasto registrado')
      setModalGasto(false)
      setFormGasto({
        expenseDate: formatMeridaDate(new Date()),
        category: 'insumos',
        description: '',
        amountMxn: '',
        paymentMethod: 'cash',
        notes: '',
      })
    } catch (error) {
      toast.error(error?.message || 'No se pudo registrar el gasto')
    }
  }

  const handleDeleteExpense = async (expenseId) => {
    const ok = window.confirm('Eliminar gasto. Baja lógica, historial se conserva.')
    if (!ok) return
    try {
      await deleteExpenseMutation.mutateAsync(expenseId)
      toast.success('Gasto eliminado')
    } catch (error) {
      toast.error(error?.message || 'No se pudo eliminar el gasto')
    }
  }

  const transaccionesRef = useRef(null)
  const gastosRef = useRef(null)

  // Lleva a la sección (mismo rango de fechas: todo vive en este componente) y le pasa el foco.
  const irASeccion = (ref) => {
    requestAnimationFrame(() => {
      const el = ref.current
      if (!el) return
      const sinMovimiento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView?.({ behavior: sinMovimiento ? 'auto' : 'smooth', block: 'start' })
      el.focus?.({ preventScroll: true })
    })
  }

  const verIngresos = () => {
    setFiltroActivo('ingresos')
    setTxExpandidas(false)
    irASeccion(transaccionesRef)
  }

  const verGastos = () => irASeccion(gastosRef)

  const panel = {
    background: 'var(--neutral-card)',
    border: '1px solid var(--neutral-border)',
    borderRadius: 12,
    padding: '20px 24px',
    marginBottom: 16,
  }

  return (
    <>
      <div className={inPanel ? undefined : styles.page}>
        <DateNavigator
          modo="libre"
          darkMode
          inicial="hoy"
          onChange={(value) => {
            const map = { hoy: 'dia', semana: 'semana', mes: 'mes', todos: 'todos', fecha: 'fecha', rango: 'rango' }
            setRango(map[value.tipo] ?? 'dia')
            setFechaEspecifica(value.fecha ?? null)
            setFechaDesde(value.fechaDesde ?? null)
            setFechaHasta(value.fechaHasta ?? null)
            setTxExpandidas(false)
          }}
        />

        {hasAnyError && (
          <div style={{ marginBottom: 16, padding: '12px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', fontFamily: 'var(--font-body)', fontSize: 13 }}>
            No se pudieron cargar los KPIs financieros.
          </div>
        )}

        {alertas.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
            {alertas.map((alerta, idx) => (
              <div key={idx} style={{
                background: alerta.tipo === 'danger' ? 'rgba(239,68,68,0.08)' : alerta.tipo === 'warning' ? 'rgba(245,158,11,0.08)' : 'rgba(59,130,246,0.08)',
                border: `1px solid ${alerta.tipo === 'danger' ? 'rgba(239,68,68,0.3)' : alerta.tipo === 'warning' ? 'rgba(245,158,11,0.3)' : 'rgba(59,130,246,0.3)'}`,
                borderRadius: 8,
                padding: '10px 14px',
                color: alerta.tipo === 'danger' ? '#ef4444' : alerta.tipo === 'warning' ? '#f59e0b' : '#3b82f6',
                fontFamily: 'var(--font-body)',
                fontSize: 13,
              }}>
                {alerta.mensaje}
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 16 }}>
          <KpiCard
            label={`Ingresos — ${getRangeLabel(rango, fechaEspecifica, fechaDesde, fechaHasta)}`}
            valor={formatMoneyMx(kpis.sales.totalMxn)}
            sub={`${kpis.sales.count} ventas`}
            icono="💹"
            color="#22c55e"
            active={filtroActivo === 'ingresos'}
            onClick={verIngresos}
            accion="Ver ventas"
          />
          <KpiCard
            label="Gastos"
            valor={formatMoneyMx(kpis.expenses.totalMxn)}
            sub={`${kpis.expenses.count} registros`}
            icono="📉"
            color="#ef4444"
            onClick={verGastos}
            accion="Ver gastos"
          />
          <KpiCard
            label="Utilidad neta"
            valor={formatMoneyMx(kpis.net.totalMxn)}
            sub="Ingresos - gastos"
            icono="📊"
            color={kpis.net.totalMxn >= 0 ? '#22c55e' : '#ef4444'}
          />
          <KpiCard
            label="Ticket promedio"
            valor={formatMoneyMx(kpis.sales.count > 0 ? kpis.sales.totalMxn / kpis.sales.count : 0)}
            sub="Por venta"
            icono="🎟️"
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', gap: 12, marginBottom: 16 }}>
          <div style={{ ...panel, minWidth: 0 }}>
            <PanelTitle
              title="Dinero que entró por día"
              sub="Toca una columna para ver el detalle del día."
            />
            {dailyHistoricalQuery.isError ? (
              <EmptyState>No se pudo cargar la serie por día. Recarga la página para intentarlo de nuevo.</EmptyState>
            ) : (
              <IngresosPorDia
                items={dailyHistoricalQuery.data?.items ?? []}
                from={dashboardRange.from}
                to={dashboardRange.to}
                isLoading={dailyHistoricalQuery.isLoading}
              />
            )}
          </div>

          <div style={panel}>
            <PanelTitle
              title={`Método de pago Punto de venta — Rango de fecha: ${getRangeLabel(rango, fechaEspecifica, fechaDesde, fechaHasta)}`}
              sub="Ventas del rango seleccionado"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[
                ['Efectivo', kpis.paymentMethods.cashMxn],
                ['Tarjeta de crédito', kpis.paymentMethods.cardMxn],
                ['Transferencia', kpis.paymentMethods.transferMxn],
                ['Mercado Pago', kpis.paymentMethods.mercadoPagoMxn],
                ['Otro', kpis.paymentMethods.otherMxn],
              ].map(([method, amount]) => {
                const pct = Math.round((Number(amount ?? 0) / (kpis.sales.totalMxn || 1)) * 100)
                return (
                  <div key={method}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontFamily: 'var(--font-body)', fontSize: 13, color: 'var(--text-secondary)' }}>
                        {METODO_ICONS[method]} {paymentMethodLabel(method)}
                      </span>
                      <span style={{ fontFamily: 'var(--font-body)', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {formatMoneyMx(amount)} <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>({pct}%)</span>
                      </span>
                    </div>
                    <div style={{ height: 6, background: 'var(--neutral-border)', borderRadius: 3 }}>
                      <div style={{ height: '100%', width: `${Math.min(100, pct)}%`, background: '#7B1E22', borderRadius: 3 }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <div style={panel} ref={transaccionesRef} tabIndex={-1} className={fin.seccionDestino} aria-label="Transacciones">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: 15, color: 'var(--text-primary)' }}>
              Transacciones
              <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-body)', fontWeight: 400 }}>
                ({txFiltered.length} registros)
              </span>
              {ventasRecortadas && (
                <span style={{ display: 'block', marginTop: 4, fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-body)', fontWeight: 400 }}>
                  Se muestran las {LIMITE_VENTAS_RANGO} ventas más recientes del rango. Para verlas todas, descarga el CSV de ventas.
                </span>
              )}
              {filtroActivo && (
                <button
                  onClick={() => setFiltroActivo(null)}
                  style={{
                    marginLeft: 10,
                    fontSize: 11,
                    fontFamily: 'var(--font-body)',
                    background: '#7B1E2233',
                    border: '1px solid #7B1E22',
                    color: '#E8A4AD',
                    borderRadius: 4,
                    padding: '2px 8px',
                    cursor: 'pointer',
                  }}
                >
                  Filtro: {filtroActivo} ×
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                className={styles.searchInput}
                style={{ width: 180 }}
                type="text"
                placeholder="Buscar..."
                value={busqueda}
                onChange={(event) => {
                  setBusqueda(event.target.value)
                  setTxExpandidas(false)
                }}
              />
              <button
                className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
                onClick={() => (hayFiltroTx ? handleExportTransactionsCsv() : handleExportFinanceCsv('summary'))}
                disabled={exportingType === 'summary'}
              >
                {exportingType === 'summary' ? 'Descargando...' : 'CSV'}
              </button>
              <button
                className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
                onClick={handleExportTransactionsExcel}
              >
                Excel
              </button>
            </div>
          </div>

          {metodoChips.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div role="group" aria-label="Filtrar por método de pago" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[{ id: null, label: 'Todos', count: txSinMetodo.length }, ...metodoChips].map((chip) => {
                  const activo = metodoActivo === chip.id
                  return (
                    <button
                      key={chip.id ?? 'todos'}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => { setMetodoFiltro(chip.id); setTxExpandidas(false) }}
                      style={{
                        minHeight: 44,
                        padding: '0 14px',
                        borderRadius: 999,
                        border: `1px solid ${activo ? '#7B1E22' : 'var(--neutral-border)'}`,
                        background: activo ? 'rgba(123,30,34,0.25)' : 'transparent',
                        color: activo ? 'var(--text-primary)' : 'var(--text-secondary)',
                        fontFamily: 'var(--font-body)',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {chip.label} <span style={{ opacity: 0.7, fontWeight: 500 }}>({chip.count})</span>
                    </button>
                  )
                })}
              </div>
              {metodoActivo && (
                <div style={{ marginTop: 8, fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)' }}>
                  Total en {metodoChips.find((chip) => chip.id === metodoActivo)?.label}: <strong style={{ color: 'var(--text-primary)' }}>{formatMoneyMx(totalMetodo)}</strong>
                </div>
              )}
            </div>
          )}

          {exportMessage && (
            <div style={{ marginBottom: 12, fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)' }}>
              {exportMessage}
            </div>
          )}

          <table className={styles.table}>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Concepto</th>
                <th>Producto</th>
                <th>Tipo</th>
                <th>Método</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {txFiltered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState>Sin transacciones en este período</EmptyState>
                  </td>
                </tr>
              ) : txVisible.map((row) => (
                <tr key={row.id}>
                  <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>{formatDateTimeMx(row.fecha)}</td>
                  <td style={{ fontWeight: 500 }}>{row.concepto}</td>
                  <td style={{ fontSize: 13, color: row.producto === '—' ? 'var(--text-muted)' : 'var(--text-primary)' }}>{row.producto}</td>
                  <td>
                    <span className={`${styles.badge} ${row.tipo === 'venta' ? styles.badgeCompletada : styles.badgeCancelada}`}>
                      {row.tipo}
                    </span>
                  </td>
                  <td>
                    <span className={`${styles.badge} ${styles.badgeConfirmada}`}>
                      {METODO_ICONS[row.metodoPago ?? 'cash']} {paymentMethodLabel(row.metodoPago)}
                    </span>
                  </td>
                  <td style={{ fontWeight: 600, color: row.monto < 0 ? '#ef4444' : '#22c55e' }}>
                    {row.monto < 0 ? '−' : ''}{formatMoneyMx(Math.abs(row.monto))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {hayMasTx && (
            <button
              onClick={() => setTxExpandidas((value) => !value)}
              style={{
                width: '100%',
                marginTop: 12,
                padding: '9px 0',
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.08)',
                background: 'rgba(255,255,255,0.03)',
                color: 'rgba(255,255,255,0.5)',
                fontFamily: 'var(--font-body)',
                fontSize: 13,
                cursor: 'pointer',
                transition: 'all 0.2s',
              }}
            >
              {txExpandidas ? '▲ Ver menos' : `▼ Ver ${txFiltered.length - 5} más`}
            </button>
          )}
        </div>

        <div style={panel} ref={gastosRef} tabIndex={-1} className={fin.seccionDestino} aria-label="Gastos">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
            <div style={{ fontFamily: 'var(--font-heading)', fontSize: 15, color: 'var(--text-primary)' }}>
              Gastos — {getRangeLabel(rango, fechaEspecifica, fechaDesde, fechaHasta)}
              {gastosRecortados && (
                <span style={{ display: 'block', marginTop: 4, fontSize: 12, color: 'var(--text-muted)', fontFamily: 'var(--font-body)', fontWeight: 400 }}>
                  Se muestran los {expensesItems.length} gastos más recientes de {totalGastos}. Para verlos todos, descarga el CSV de gastos.
                </span>
              )}
            </div>
            <button
              onClick={() => setModalGasto(true)}
              style={{
                padding: '8px 20px',
                borderRadius: 8,
                border: 'none',
                cursor: 'pointer',
                fontFamily: 'var(--font-body)',
                fontSize: 13,
                background: '#7B1E22',
                color: '#fff',
              }}
            >
              + Registrar gasto
            </button>
          </div>

          <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            {[
              { label: 'Ingresos', val: kpis.sales.totalMxn, color: '#22c55e' },
              { label: 'Gastos', val: -kpis.expenses.totalMxn, color: '#ef4444' },
              { label: 'Utilidad', val: kpis.net.totalMxn, color: kpis.net.totalMxn >= 0 ? '#22c55e' : '#ef4444', bold: true },
            ].map(({ label, val, color, bold }) => (
              <div
                key={label}
                style={{
                  flex: '1 1 140px',
                  background: '#1E1014',
                  borderRadius: 10,
                  padding: '12px 16px',
                  border: `1px solid ${color}33`,
                }}
              >
                <div style={{ fontFamily: 'var(--font-body)', fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>{label}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: bold ? 22 : 18, color }}>
                  {formatMoneyMx(val)}
                </div>
              </div>
            ))}
          </div>

          {expensesItems.length === 0 ? (
            <EmptyState>Sin gastos en este período</EmptyState>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Categoría</th>
                  <th>Descripción</th>
                  <th>Método</th>
                  <th>Monto</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {expensesItems.map((expense) => (
                  <tr key={expense.id}>
                    <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>{formatDateMx(expense.expenseDate ?? expense.createdAt)}</td>
                    <td style={{ fontWeight: 500 }}>{expense.category}</td>
                    <td style={{ fontWeight: 500 }}>{expense.description}</td>
                    <td>
                      <span className={`${styles.badge} ${styles.badgeSlow}`}>
                        {paymentMethodLabel(expense.paymentMethod)}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600, color: '#ef4444' }}>
                      −{formatMoneyMx(expense.amountMxn)}
                    </td>
                    <td>
                      <button
                        onClick={() => handleDeleteExpense(expense.id)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 16 }}
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className={fin.filaResumen}>
        <div style={{ ...panel, marginBottom: 0, minWidth: 0 }}>
          <PanelTitle title="Resumen del día" sub="Ventas y gastos recientes." />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 16 }}>
            {[
              { label: 'Ventas', value: formatMoneyMx(kpis.sales.totalMxn), helper: `${kpis.sales.count} ventas`, color: '#22c55e' },
              { label: 'Gastos', value: formatMoneyMx(kpis.expenses.totalMxn), helper: `${kpis.expenses.count} registros`, color: '#ef4444' },
              { label: 'Neto', value: formatMoneyMx(kpis.net.totalMxn), helper: 'Ingresos - gastos', color: kpis.net.totalMxn >= 0 ? '#22c55e' : '#ef4444' },
              { label: 'Corte', value: todayClosing.isClosed ? 'Cerrado' : 'Abierto', helper: todayClosing.date ? `Fecha ${formatDateMx(todayClosing.date)}` : 'Sin fecha', color: todayClosing.isClosed ? '#22c55e' : '#F59E0B' },
            ].map((item) => (
              <div key={item.label} style={{ background: '#2C1A1E', borderRadius: 8, padding: '12px 14px', border: `1px solid ${item.color}33` }}>
                <div style={{ fontFamily: 'var(--font-body)', fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{item.label}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: item.color }}>{item.value}</div>
                <div style={{ fontFamily: 'var(--font-body)', fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{item.helper}</div>
              </div>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 12 }}>
            <div>
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>
                Ventas recientes
              </div>
              <div className={styles.miniList}>
                {recentSales.length > 0 ? recentSales.map((sale) => {
                  const rawItems = Array.isArray(sale.raw?.items) ? sale.raw.items : []
                  const productoNombre = (() => {
                    if (rawItems.length) {
                      const names = rawItems
                        .map((i) => i.name ?? i.nombre ?? i.display_name ?? i.displayName ?? '')
                        .filter((n) => n && n !== 'Item')
                      if (names.length) return names.join(', ')
                    }
                    return sale.raw?.package_name ?? sale.raw?.packageName ?? sale.raw?.product_name ?? sale.raw?.productName ?? ''
                  })()
                  return (
                  <div key={sale.folio ?? sale.id} className={styles.miniItem}>
                    <div className={styles.miniAvatar}>{(sale.customerName || sale.customerEmail || 'V').charAt(0).toUpperCase()}</div>
                    <div>
                      <div className={styles.miniName}>{sale.customerName || sale.customerEmail || 'Venta mostrador'}</div>
                      {productoNombre && (
                        <div style={{ fontFamily: 'var(--font-body)', fontSize: 11, color: '#E8A4AD', marginBottom: 2 }}>
                          {productoNombre}
                        </div>
                      )}
                      <div className={styles.miniSub}>{sale.folio} · {paymentMethodLabel(sale.paymentMethod)} · {formatDateTimeMx(sale.createdAt)}</div>
                    </div>
                    <div className={styles.miniRight}>
                      <div className={styles.miniVal}>{formatMoneyMx(sale.totalMxn)}</div>
                      <Badge color="green">Pagado</Badge>
                    </div>
                  </div>
                  )
                }) : (
                  <EmptyState>Sin ventas registradas</EmptyState>
                )}
              </div>
            </div>

            <div>
              <div style={{ fontFamily: 'var(--font-heading)', fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>
                Gastos recientes
              </div>
              <div className={styles.miniList}>
                {recentExpenses.length > 0 ? recentExpenses.map((expense) => (
                  <div key={expense.id ?? expense.description} className={styles.miniItem}>
                    <div className={styles.miniAvatar}>🧾</div>
                    <div>
                      <div className={styles.miniName}>{expense.description || expense.category}</div>
                      <div className={styles.miniSub}>{expense.category} · {paymentMethodLabel(expense.paymentMethod)} · {formatDateTimeMx(expense.createdAt)}</div>
                    </div>
                    <div className={styles.miniRight}>
                      <div className={styles.miniVal}>{formatMoneyMx(expense.amountMxn)}</div>
                      <Badge color="red">Activo</Badge>
                    </div>
                  </div>
                )) : (
                  <EmptyState>Sin gastos recientes.</EmptyState>
                )}
              </div>
            </div>
          </div>
        </div>

        <div style={{ ...panel, marginBottom: 0, minWidth: 0 }}>
          <PanelTitle
            title="¿En qué se gastó y qué se vendió?"
            sub={`Por categoría — ${getRangeLabel(rango, fechaEspecifica, fechaDesde, fechaHasta)}`}
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 16 }}>
            {[
              {
                titulo: 'Gastos por categoría',
                icono: '🧾',
                color: '#ef4444',
                vacio: 'Sin gastos en este periodo.',
                filas: categories.expenseCategories.map((item) => ({
                  clave: `expense-${item.category}`,
                  nombre: item.category,
                  detalle: `${item.count} gasto${item.count !== 1 ? 's' : ''}`,
                  monto: Number(item.totalMxn ?? 0),
                })),
              },
              {
                titulo: 'Ventas por categoría',
                icono: '🛍️',
                color: '#22c55e',
                vacio: 'Sin ventas de productos en este periodo.',
                filas: categories.productCategories.map((item) => ({
                  clave: `product-${item.category}`,
                  nombre: item.category,
                  detalle: `${item.itemsSold} vendido${item.itemsSold !== 1 ? 's' : ''}`,
                  monto: Number(item.totalMxn ?? 0),
                })),
              },
            ].map((grupo) => {
              const maximo = Math.max(1, ...grupo.filas.map((fila) => fila.monto))
              return (
                <div key={grupo.titulo} style={{ minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-heading)', fontSize: 14, color: 'var(--text-secondary)', marginBottom: 12 }}>
                    {grupo.icono} {grupo.titulo}
                  </div>
                  {grupo.filas.length === 0 ? (
                    <EmptyState>{grupo.vacio}</EmptyState>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {grupo.filas.map((fila) => (
                        <div key={fila.clave}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4, fontFamily: 'var(--font-body)', fontSize: 13 }}>
                            <span style={{ minWidth: 0, color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>
                              {fila.nombre} <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>· {fila.detalle}</span>
                            </span>
                            <span style={{ fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>{formatMoneyMx(fila.monto)}</span>
                          </div>
                          <div style={{ height: 6, background: 'var(--neutral-border)', borderRadius: 3 }}>
                            <div style={{ height: '100%', width: `${Math.round((fila.monto / maximo) * 100)}%`, background: grupo.color, opacity: 0.75, borderRadius: 3 }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
          <button
            className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
            onClick={() => handleExportVentasCsv()}
            disabled={exportingType === 'sales'}
          >
            {exportingType === 'sales' ? 'Descargando...' : 'CSV Ventas'}
          </button>
          <button
            className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
            onClick={() => handleExportFinanceCsv('expenses')}
            disabled={exportingType === 'expenses'}
          >
            {exportingType === 'expenses' ? 'Descargando...' : 'CSV Gastos'}
          </button>
          <button
            className={`${styles.btn} ${styles.btnSecondary} ${styles.btnSm}`}
            onClick={() => handleExportFinanceCsv('cash_closings')}
            disabled={exportingType === 'cash_closings'}
          >
            {exportingType === 'cash_closings' ? 'Descargando...' : 'CSV Cortes'}
          </button>
        </div>
      </div>

      {modalGasto && createPortal(
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
          onClick={() => setModalGasto(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Registrar gasto"
            style={{ background: '#1E1014', borderRadius: 16, padding: 32, width: '90%', maxWidth: 460, border: '1px solid #3C2A2E' }}
            onClick={(event) => event.stopPropagation()}
          >
            <h2 style={{ fontFamily: 'var(--font-display)', fontWeight: 400, fontSize: 20, margin: '0 0 24px', color: '#F5EDE8' }}>
              Registrar gasto
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[
                { label: 'Fecha', key: 'expenseDate', type: 'date' },
                { label: 'Categoría', key: 'category', type: 'text' },
                { label: 'Descripción', key: 'description', type: 'text' },
                { label: 'Monto', key: 'amountMxn', type: 'number' },
                { label: 'Método', key: 'paymentMethod', type: 'select' },
              ].map(({ label, key, type }) => (
                <div key={key}>
                  <label style={{ display: 'block', fontFamily: 'var(--font-body)', fontSize: 13, color: '#A69A93', marginBottom: 6 }}>{label}</label>
                  {type === 'select' ? (
                    <select
                      value={formGasto[key]}
                      onChange={(event) => setFormGasto((current) => ({ ...current, [key]: event.target.value }))}
                      style={{ width: '100%', padding: '10px 12px', background: '#2C1A1E', border: '1px solid #3C2A2E', borderRadius: 8, color: 'white', fontFamily: 'var(--font-body)', fontSize: 14, boxSizing: 'border-box' }}
                    >
                      {Object.entries(METODO_LABELS).map(([value, text]) => (
                        <option key={value} value={value}>{text}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={type}
                      value={formGasto[key]}
                      onChange={(event) => setFormGasto((current) => ({ ...current, [key]: event.target.value }))}
                      style={{ width: '100%', padding: '10px 12px', background: '#2C1A1E', border: '1px solid #3C2A2E', borderRadius: 8, color: 'white', fontFamily: 'var(--font-body)', fontSize: 14, boxSizing: 'border-box' }}
                    />
                  )}
                </div>
              ))}
              <div>
                <label style={{ display: 'block', fontFamily: 'var(--font-body)', fontSize: 13, color: '#A69A93', marginBottom: 6 }}>Notas</label>
                <textarea
                  rows={3}
                  value={formGasto.notes}
                  onChange={(event) => setFormGasto((current) => ({ ...current, notes: event.target.value }))}
                  style={{ width: '100%', padding: '10px 12px', background: '#2C1A1E', border: '1px solid #3C2A2E', borderRadius: 8, color: 'white', fontFamily: 'var(--font-body)', fontSize: 14, boxSizing: 'border-box', resize: 'vertical' }}
                />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 24 }}>
              <button
                onClick={handleCreateExpense}
                disabled={createExpenseMutation.isPending}
                style={{ padding: 14, borderRadius: 8, border: 'none', background: '#7B1E22', color: '#fff', fontFamily: 'var(--font-body)', fontSize: 15, cursor: 'pointer' }}
              >
                {createExpenseMutation.isPending ? 'Guardando...' : 'Guardar gasto'}
              </button>
              <button
                onClick={() => setModalGasto(false)}
                style={{ padding: 10, borderRadius: 8, border: '1px solid #3C2A2E', background: 'transparent', color: '#A69A93', fontFamily: 'var(--font-body)', fontSize: 14, cursor: 'pointer' }}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </>
  )
}
