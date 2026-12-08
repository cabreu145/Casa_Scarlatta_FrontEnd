import toast from 'react-hot-toast'
import { useMemo, useState } from 'react'
import { CalendarDays, Check, Pencil, Plus, Search, Star, Trash2, Users, Pause, Play, Package, Tag } from 'lucide-react'
import styles from '../AdminPanel.module.css'
import paq from './PaquetesSection.module.css'
import PaginationControls from '@/components/ui/PaginationControls'
import {
  formatPackageCreditsLabel,
  formatPackageShareabilityLabel,
  getPackageBenefits,
  getPackageCredits,
  getPackageDisplayName,
} from '@/utils/packageDisplay'

const BENEFICIOS_VISIBLES = 3

const ETIQUETA_TOTAL = { all: 'Paquetes', active: 'A la venta', inactive: 'Pausados' }

const FILTROS_ESTADO = [
  { value: 'all', label: 'Todos' },
  { value: 'active', label: 'A la venta' },
  { value: 'inactive', label: 'Pausados' },
]

function precioDe(p) {
  const precio = Number(p?.priceMxn ?? p?.price_mxn ?? p?.precio ?? 0)
  return Number.isFinite(precio) ? precio : 0
}

function diasDe(p) {
  const dias = Number(p?.durationDays ?? p?.duration_days ?? p?.vigencia ?? 0)
  return Number.isFinite(dias) && dias > 0 ? dias : 0
}

function estaActivo(p, useApiMode) {
  if (!useApiMode) return p?.isActive ?? p?.is_active ?? true
  return Boolean(p?.isActive ?? p?.is_active)
}

function esDestacado(p) {
  return Boolean(p?.isFeatured ?? p?.is_featured ?? p?.destacado)
}

function formatoDinero(valor) {
  return `$${Number(valor || 0).toLocaleString('es-MX', { maximumFractionDigits: 0 })}`
}

function textoVigencia(p) {
  const dias = diasDe(p)
  if (!dias) return 'Vigencia por definir'
  return `Vigente ${dias} ${dias === 1 ? 'día' : 'días'}`
}

function formularioEdicion(p, useApiMode) {
  return {
    nombre: useApiMode ? String(p.name ?? '') : String(p.name ?? p.nombre ?? ''),
    precio: String(p.precio ?? p.priceMxn ?? p.price_mxn ?? 0),
    clases: String(useApiMode ? (p.creditos ?? p.clases ?? 0) : (p.clases ?? p.creditos ?? 0)),
    vigencia: String(p.vigencia ?? p.durationDays ?? p.duration_days ?? ''),
    destacado: esDestacado(p),
    ...(useApiMode ? { isActive: Boolean(p.isActive) } : {}),
    limitOneSpotPerOccurrence: Boolean(p.limitOneSpotPerOccurrence ?? p.limit_one_spot_per_occurrence ?? false),
    purchaseOncePerUser: Boolean(p.purchaseOncePerUser ?? p.purchase_once_per_user ?? false),
    beneficios: [...getPackageBenefits(p)],
    isShareable: Boolean(p.isShareable),
    maxBeneficiaries: Number(p.maxBeneficiaries ?? p.max_beneficiaries ?? 0),
  }
}

function TarjetaPaquete({ p, useApiMode, onEditar, onEliminar, onToggleActivo, onTogglePopular }) {
  const nombre = getPackageDisplayName(p)
  const creditos = getPackageCredits(p)
  const ilimitado = creditos >= 450
  const precio = precioDe(p)
  const activo = estaActivo(p, useApiMode)
  const destacado = esDestacado(p)
  const beneficios = getPackageBenefits(p)
  const compartible = formatPackageShareabilityLabel(p)
  const precioPorClase = !ilimitado && creditos > 1 && precio > 0 ? precio / creditos : 0
  const dias = diasDe(p)

  const clases = [paq.card, destacado ? paq.cardPopular : '', activo ? '' : paq.cardPausada].filter(Boolean).join(' ')

  return (
    <article className={clases} aria-label={`Paquete ${nombre}`}>
      {destacado && (
        <div className={paq.cintaPopular}>
          <Star size={12} fill="currentColor" aria-hidden="true" /> Más popular
        </div>
      )}

      <div className={paq.cardArriba}>
        <span className={`${paq.estado} ${activo ? paq.estadoActivo : paq.estadoPausado}`}>
          {activo ? 'A la venta' : 'Pausado'}
        </span>
        {compartible && (
          <span className={paq.iconoCompartir} title={compartible}>
            <Users size={14} aria-hidden="true" />
          </span>
        )}
      </div>

      <h3 className={paq.nombre}>{nombre}</h3>
      <p className={paq.resumen}>
        {formatPackageCreditsLabel(p)}
        {dias ? ` · ${dias} ${dias === 1 ? 'día' : 'días'}` : ''}
      </p>

      <div className={paq.hero}>
        <div className={paq.creditos} aria-hidden="true">
          <span className={paq.creditosNum}>{ilimitado ? '∞' : creditos}</span>
          <span className={paq.creditosTxt}>{ilimitado || creditos !== 1 ? 'clases' : 'clase'}</span>
        </div>
        <div className={paq.precioBloque}>
          <div className={paq.precio}>
            {formatoDinero(precio)} <span>MXN</span>
          </div>
          {precioPorClase > 0 && (
            <div className={paq.porClase}>≈ {formatoDinero(precioPorClase)} por clase</div>
          )}
        </div>
      </div>

      <div className={paq.vigencia}>
        <CalendarDays size={14} aria-hidden="true" />
        {textoVigencia(p)}
      </div>

      {beneficios.length > 0 && (
        <ul className={paq.beneficios}>
          {beneficios.slice(0, BENEFICIOS_VISIBLES).map((b) => (
            <li key={b}>
              <Check size={14} aria-hidden="true" />
              <span>{b}</span>
            </li>
          ))}
          {beneficios.length > BENEFICIOS_VISIBLES && (
            <li className={paq.beneficiosMas}>y {beneficios.length - BENEFICIOS_VISIBLES} más…</li>
          )}
        </ul>
      )}

      {(p.limitOneSpotPerOccurrence || p.purchaseOncePerUser || compartible) && (
        <div className={paq.reglas}>
          {p.limitOneSpotPerOccurrence && <span className={paq.regla}>1 lugar por clase</span>}
          {p.purchaseOncePerUser && <span className={paq.regla}>Compra única</span>}
          {compartible && <span className={paq.regla}>{compartible}</span>}
        </div>
      )}

      <div className={paq.acciones}>
        <button type="button" className={`${paq.accion} ${paq.accionPrincipal}`} onClick={onEditar}>
          <Pencil size={15} aria-hidden="true" /> Editar
        </button>
        <button
          type="button"
          className={`${paq.accion} ${destacado ? paq.accionPopularOn : ''}`}
          onClick={onTogglePopular}
          aria-pressed={destacado}
          title={destacado ? 'Quitar la etiqueta «Más popular»' : 'Mostrar este paquete como «Más popular»'}
        >
          <Star size={15} fill={destacado ? 'currentColor' : 'none'} aria-hidden="true" />
          {destacado ? 'Quitar popular' : 'Marcar popular'}
        </button>
        {onToggleActivo && (
          <button
            type="button"
            className={paq.accion}
            onClick={onToggleActivo}
            title={activo ? 'Deja de venderse, pero no se borra' : 'Vuelve a estar disponible para comprar'}
          >
            {activo ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
            {activo ? 'Pausar venta' : 'Volver a vender'}
          </button>
        )}
        <button type="button" className={`${paq.accion} ${paq.accionPeligro}`} onClick={onEliminar}>
          <Trash2 size={15} aria-hidden="true" /> Eliminar
        </button>
      </div>
    </article>
  )
}

export default function PaquetesSection({
  paquetes,
  openModal,
  setModalEditPaquete,
  setEditPaqueteForm,
  eliminarPaquete,
  marcarDestacado,
  useApiMode = false,
  isLoading = false,
  error = '',
  total = 0,
  page = 1,
  pageSize = 20,
  search = '',
  setSearch,
  status = 'all',
  setStatus,
  onPageChange,
  onToggleActive,
  onToggleFeatured,
}) {
  const [packageToInactivate, setPackageToInactivate] = useState(null)
  const [busquedaLocal, setBusquedaLocal] = useState('')
  const [estadoLocal, setEstadoLocal] = useState('all')
  const totalPages = Math.max(1, Math.ceil((total || paquetes.length || 0) / pageSize))

  // En modo API la búsqueda y el filtro van al backend; sin API se filtra aquí.
  const busqueda = useApiMode ? search : busquedaLocal
  const estado = useApiMode ? status : estadoLocal
  const cambiarBusqueda = (valor) => (useApiMode ? setSearch?.(valor) : setBusquedaLocal(valor))
  const cambiarEstado = (valor) => (useApiMode ? setStatus?.(valor) : setEstadoLocal(valor))

  const visibles = useMemo(() => {
    if (useApiMode) return paquetes
    const texto = busquedaLocal.trim().toLowerCase()
    return paquetes.filter((p) => {
      const activo = estaActivo(p, false)
      if (estadoLocal === 'active' && !activo) return false
      if (estadoLocal === 'inactive' && activo) return false
      return !texto || getPackageDisplayName(p).toLowerCase().includes(texto)
    })
  }, [paquetes, useApiMode, busquedaLocal, estadoLocal])

  const resumen = useMemo(() => {
    const popular = visibles.find(esDestacado)
    const precios = visibles.map(precioDe).filter((v) => v > 0)
    return {
      total: useApiMode ? (total || visibles.length) : visibles.length,
      desde: precios.length ? Math.min(...precios) : 0,
      popular: popular ? getPackageDisplayName(popular) : '',
    }
  }, [visibles, useApiMode, total])

  const editar = (p) => {
    setModalEditPaquete(p)
    setEditPaqueteForm(formularioEdicion(p, useApiMode))
  }

  const togglePopular = (p) => {
    if (useApiMode) {
      onToggleFeatured?.(p.id, !esDestacado(p))
      return
    }
    marcarDestacado?.(p.id)
    toast.success(`"${getPackageDisplayName(p)}" marcado como popular`)
  }

  const hayFiltro = Boolean(String(busqueda ?? '').trim()) || estado !== 'all'

  return (
    <>
      <div className={paq.resumenGrid}>
        <div className={paq.tile}>
          <span className={paq.tileIcono}><Package size={18} aria-hidden="true" /></span>
          <div>
            <div className={paq.tileValor}>{resumen.total}</div>
            <div className={paq.tileEtiqueta}>{ETIQUETA_TOTAL[estado] ?? 'Paquetes'}</div>
          </div>
        </div>
        <div className={paq.tile}>
          <span className={`${paq.tileIcono} ${paq.tileIconoVerde}`}><Tag size={18} aria-hidden="true" /></span>
          <div>
            <div className={paq.tileValor}>{resumen.desde ? formatoDinero(resumen.desde) : '—'}</div>
            <div className={paq.tileEtiqueta}>Precio desde</div>
          </div>
        </div>
        <div className={`${paq.tile} ${paq.tilePopular}`}>
          <span className={`${paq.tileIcono} ${paq.tileIconoDorado}`}><Star size={18} aria-hidden="true" /></span>
          <div className={paq.tileTexto}>
            <div className={paq.tileValorTexto}>{resumen.popular || 'Ninguno'}</div>
            <div className={paq.tileEtiqueta}>Más popular</div>
          </div>
        </div>
      </div>

      <div className={paq.toolbar}>
        <label className={paq.buscador}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar paquete..."
            aria-label="Buscar paquete"
            value={busqueda}
            onChange={(event) => cambiarBusqueda(event.target.value)}
          />
        </label>
        <div className={paq.filtros} role="group" aria-label="Filtrar por estado">
          {FILTROS_ESTADO.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={estado === f.value}
              className={`${paq.filtro}${estado === f.value ? ' ' + paq.filtroActivo : ''}`}
              onClick={() => cambiarEstado(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <button className={`${styles.btn} ${styles.btnPrimary} ${paq.nuevo}`} onClick={() => openModal('paquete')}>
          + Nuevo Paquete
        </button>
      </div>

      {error && (
        <div className={paq.aviso} role="alert">
          No pudimos cargar los paquetes. {error} Revisa tu conexión e intenta de nuevo.
        </div>
      )}
      {isLoading && <div className={paq.cargando}>Cargando paquetes…</div>}

      {!isLoading && visibles.length === 0 ? (
        <div className={paq.vacio}>
          <span className={paq.vacioIcono}><Package size={28} aria-hidden="true" /></span>
          <h3>{hayFiltro ? 'No encontramos paquetes con ese filtro' : 'Aún no tienes paquetes'}</h3>
          <p>
            {hayFiltro
              ? 'Prueba con otra palabra o elige «Todos».'
              : 'Crea tu primer paquete para que tus clientes puedan comprar clases.'}
          </p>
          {!hayFiltro && (
            <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => openModal('paquete')}>
              <Plus size={15} aria-hidden="true" /> Crear paquete
            </button>
          )}
        </div>
      ) : (
        <div className={paq.grid}>
          {visibles.map((p) => (
            <TarjetaPaquete
              key={p.id}
              p={p}
              useApiMode={useApiMode}
              onEditar={() => editar(p)}
              onEliminar={() => setPackageToInactivate(p)}
              onToggleActivo={useApiMode && onToggleActive ? () => onToggleActive(p.id, !estaActivo(p, true)) : undefined}
              onTogglePopular={() => togglePopular(p)}
            />
          ))}
        </div>
      )}

      {useApiMode && totalPages > 1 && (
        <div style={{ marginTop: 16 }}>
          <PaginationControls
            page={page}
            totalPages={totalPages}
            label="Paquetes"
            compact
            onPrev={() => onPageChange?.(Math.max(1, page - 1))}
            onNext={() => onPageChange?.(Math.min(totalPages, page + 1))}
          />
        </div>
      )}

      {packageToInactivate && (
        <div
          className={`${styles.modalOverlay} ${styles.open}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) setPackageToInactivate(null)
          }}
        >
          <div className={styles.modal} style={{ maxWidth: 520 }}>
            <div className={styles.modalHeader}>
              <div className={styles.modalTitle}>Eliminar paquete</div>
              <button className={styles.modalClose} onClick={() => setPackageToInactivate(null)} aria-label="Cerrar">×</button>
            </div>
            <div style={{ padding: '8px 0 18px', color: 'var(--muted)', lineHeight: 1.5, fontFamily: 'var(--font-body)' }}>
              «{getPackageDisplayName(packageToInactivate)}» dejará de mostrarse y ya no se podrá comprar ni asignar.
              Los clientes que ya lo tienen lo conservan y el historial se guarda.
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
              <button className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setPackageToInactivate(null)}>
                Cancelar
              </button>
              <button
                className={`${styles.btn} ${styles.btnPrimary}`}
                style={{ background: '#ef4444', borderColor: '#ef4444' }}
                onClick={async () => {
                  const pkg = packageToInactivate
                  setPackageToInactivate(null)
                  await eliminarPaquete?.(pkg.id)
                }}
              >
                Eliminar paquete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
