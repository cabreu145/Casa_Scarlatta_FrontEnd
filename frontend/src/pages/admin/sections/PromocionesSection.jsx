import { useState } from 'react'
import toast from 'react-hot-toast'
import styles from '../AdminPanel.module.css'
import promo from './PromocionesSection.module.css'
import { ListChecks, Pause, Pencil, Play, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import {
  createPackagePromotionApi,
  deletePackagePromotionApi,
  getPackagePromotionRedemptionsApi,
  getPackagePromotionsApi,
  releaseExpiredPromotionRedemptionsApi,
  updatePackagePromotionApi,
  updatePackagePromotionStatusApi,
} from '@/services/packagePromotionsApiService'
import { useEffect } from 'react'

const EMPTY_FORM = {
  name: '',
  description: '',
  promotion_type: 'percentage_discount',
  package_id: '',
  bonus_package_id: '',
  discount_percent: '',
  minimum_final_price_mxn: '1',
  usage_limit: '',
  starts_at: '',
  ends_at: '',
  is_active: true,
  applies_online: true,
  applies_admin: true,
  applies_pos: true,
}

function formatDate(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)
}

function toLocalDatetimeInput(isoStr) {
  if (!isoStr) return ''
  const d = new Date(isoStr)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function PromocionesSection({ paquetes = [], useApiMode = false, isActive = false }) {
  const [items, setItems] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [filterActive, setFilterActive] = useState('active')

  const [modal, setModal] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [redemptionsModal, setRedemptionsModal] = useState(null)
  const [redemptions, setRedemptions] = useState([])
  const [redemptionsLoading, setRedemptionsLoading] = useState(false)

  const pageSize = 20

  useEffect(() => {
    if (!useApiMode || !isActive) return
    load()
  }, [useApiMode, isActive, page, search, filterActive])

  async function load() {
    setIsLoading(true)
    setError('')
    try {
      const statusFilter = filterActive === 'all' ? undefined : filterActive
      const res = await getPackagePromotionsApi({ page, pageSize, search: search || undefined, status: statusFilter })
      setItems(res.items ?? [])
      setTotal(res.total ?? 0)
    } catch (err) {
      setError(err?.message ?? 'Error cargando promociones')
    } finally {
      setIsLoading(false)
    }
  }

  function openCreate() {
    setForm({ ...EMPTY_FORM })
    setFormError('')
    setModal('create')
  }

  function openEdit(promo) {
    setForm({
      name: promo.name ?? '',
      description: promo.description ?? '',
      promotion_type: promo.promotionType ?? 'percentage_discount',
      package_id: String(promo.packageId ?? ''),
      bonus_package_id: String(promo.bonusPackageId ?? ''),
      discount_percent: promo.discountPercent != null ? String(promo.discountPercent) : '',
      minimum_final_price_mxn: promo.minimumFinalPriceMxn != null ? String(promo.minimumFinalPriceMxn) : '1',
      usage_limit: promo.usageLimit != null ? String(promo.usageLimit) : '',
      starts_at: toLocalDatetimeInput(promo.startsAt),
      ends_at: toLocalDatetimeInput(promo.endsAt),
      is_active: promo.isActive ?? true,
      applies_online: promo.appliesOnline ?? false,
      applies_admin: promo.appliesAdmin ?? false,
      applies_pos: promo.appliesPos ?? false,
      _id: promo.id,
    })
    setFormError('')
    setModal('edit')
  }

  async function openRedemptions(promo) {
    setRedemptionsModal(promo)
    setRedemptions([])
    setRedemptionsLoading(true)
    try {
      const res = await getPackagePromotionRedemptionsApi(promo.id)
      setRedemptions(res.items ?? [])
    } catch (err) {
      toast.error('No se pudieron cargar las redenciones')
    } finally {
      setRedemptionsLoading(false)
    }
  }

  function validateForm(f) {
    if (!f.name.trim()) return 'El nombre es obligatorio.'
    if (!f.package_id) return 'Selecciona un paquete.'
    if (!f.promotion_type) return 'Selecciona el tipo de promoción.'
    if (f.promotion_type === 'percentage_discount') {
      const pct = Number(f.discount_percent)
      if (!Number.isFinite(pct) || pct < 1 || pct > 99) return 'El descuento debe ser entre 1 y 99.'
    }
    if (f.promotion_type === 'buy_one_get_one' && !f.bonus_package_id) {
      return 'Selecciona el paquete bonus.'
    }
    if (!f.applies_online && !f.applies_admin && !f.applies_pos) {
      return 'La promoción debe aplicar en al menos un canal.'
    }
    if (!f.starts_at || !f.ends_at) return 'Las fechas de inicio y fin son obligatorias.'
    return null
  }

  async function handleSave() {
    const err = validateForm(form)
    if (err) { setFormError(err); return }
    setSaving(true)
    setFormError('')
    try {
      if (modal === 'create') {
        await createPackagePromotionApi(form)
        toast.success('Promoción creada')
      } else {
        await updatePackagePromotionApi(form._id, form)
        toast.success('Promoción actualizada')
      }
      setModal(null)
      load()
    } catch (err) {
      setFormError(err?.message ?? 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleStatus(promo) {
    try {
      await updatePackagePromotionStatusApi(promo.id, !promo.isActive)
      toast.success(promo.isActive ? 'Promoción desactivada' : 'Promoción activada')
      load()
    } catch (err) {
      toast.error(err?.message ?? 'Error al cambiar estado')
    }
  }

  async function handleDelete(promo) {
    const confirmed = window.confirm(`¿Eliminar la promoción "${promo.name}"?\n\nEsta acción no se puede deshacer.`)
    if (!confirmed) return
    try {
      await deletePackagePromotionApi(promo.id)
      toast.success('Promoción eliminada')
      await load()
    } catch (err) {
      console.error('[PromocionesSection] delete error:', err)
      const msg = err?.message ?? err?.payload?.detail ?? 'No se pudo eliminar la promoción'
      toast.error(msg, { duration: 5000 })
    }
  }

  async function handleReleaseExpired() {
    try {
      await releaseExpiredPromotionRedemptionsApi()
      toast.success('Redenciones expiradas liberadas')
    } catch (err) {
      toast.error(err?.message ?? 'Error al liberar redenciones')
    }
  }

  function updateForm(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const isPercent = form.promotion_type === 'percentage_discount'
  const isBogo = form.promotion_type === 'buy_one_get_one'

  const packageName = (id) => {
    const pkg = paquetes.find((p) => String(p.id) === String(id))
    return pkg?.displayName ?? pkg?.name ?? `Paquete #${id}`
  }

  if (!useApiMode) {
    return <div style={{ padding: 24, color: 'var(--text-muted, #A69A93)', fontSize: 14 }}>Activa el modo API para gestionar promociones.</div>
  }

  return (
    <div>
      <div className={promo.toolbar}>
        <label className={promo.buscador}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            placeholder="Buscar promoción..."
            aria-label="Buscar promoción"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          />
        </label>
        <select
          className={promo.select}
          aria-label="Filtrar promociones"
          value={filterActive}
          onChange={(e) => { setFilterActive(e.target.value); setPage(1) }}
        >
          <option value="all">Todas</option>
          <option value="active">Activas</option>
          <option value="inactive">Inactivas</option>
        </select>
        <button type="button" className={promo.botonSecundario} onClick={handleReleaseExpired} title="Libera los lugares de promociones que se apartaron y no se pagaron">
          <RotateCcw size={15} aria-hidden="true" /> Liberar expiradas
        </button>
        <button type="button" className={promo.botonPrincipal} onClick={openCreate}>
          <Plus size={16} aria-hidden="true" /> Nueva promoción
        </button>
      </div>

      {error && <div className={promo.aviso} role="alert">No pudimos cargar las promociones. {error}</div>}
      {isLoading && <div className={promo.cargando}>Cargando promociones…</div>}

      {!isLoading && items.length === 0 && !error && (
        <div className={promo.vacio}>
          {search || filterActive !== 'all'
            ? 'No hay promociones con ese filtro. Prueba con otra palabra o elige «Todas».'
            : 'Aún no hay promociones. Crea la primera con «Nueva promoción».'}
        </div>
      )}

      <div className={promo.grid}>
        {items.map((p) => {
          const esBogo = p.promotionType === 'buy_one_get_one'
          const usados = p.usedCount ?? 0
          return (
            <article key={p.id} className={`${promo.card}${p.isActive ? '' : ' ' + promo.cardInactiva}`} aria-label={`Promoción ${p.name}`}>
              <div className={promo.cabeza}>
                <h3 className={promo.nombre}>{p.name}</h3>
                <button type="button" className={promo.editar} onClick={() => openEdit(p)} aria-label={`Editar promoción ${p.name}`} title="Editar">
                  <Pencil size={16} aria-hidden="true" />
                </button>
              </div>
              <div className={promo.codigo}>· {packageName(p.packageId)}</div>
              {p.description && <p className={promo.descripcion}>{p.description}</p>}

              <div className={promo.tags}>
                <span className={promo.tag}>{esBogo ? '2×1' : 'Descuento %'}</span>
                <span className={promo.tag}>Paquete</span>
              </div>

              <div className={promo.beneficio}>
                {esBogo
                  ? `Llévate ${packageName(p.bonusPackageId)} de regalo`
                  : `${p.discountPercent ?? '?'}% de descuento`}
              </div>

              <div className={promo.canales}>
                {p.appliesOnline && <span className={promo.canal}>Online</span>}
                {p.appliesAdmin && <span className={promo.canal}>Admin</span>}
                {p.appliesPos && <span className={promo.canal}>POS</span>}
              </div>

              <div className={promo.pie}>
                <div className={promo.pieFila}>
                  <span className={promo.usos}>
                    {p.usageLimit != null ? `${usados}/${p.usageLimit} usos` : `${usados} usos`}
                    {p.reservedCount > 0 ? ` · ${p.reservedCount} apartados` : ''}
                  </span>
                  <span className={`${promo.estado} ${p.isActive ? promo.estadoActiva : promo.estadoInactiva}`}>
                    {p.isActive ? 'Activa' : 'Inactiva'}
                  </span>
                </div>
                <div className={promo.fechas}>
                  {p.startsAt ? `Desde ${formatDate(p.startsAt)}` : 'Sin fecha de inicio'} · Hasta {formatDate(p.endsAt)}
                </div>
              </div>

              <div className={promo.acciones}>
                <button type="button" className={promo.accion} onClick={() => handleToggleStatus(p)}>
                  {p.isActive ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                  {p.isActive ? 'Desactivar' : 'Reactivar'}
                </button>
                <button type="button" className={promo.accion} onClick={() => openRedemptions(p)}>
                  <ListChecks size={16} aria-hidden="true" /> Ver redenciones
                </button>
                <button type="button" className={`${promo.accion} ${promo.accionPeligro}`} onClick={() => handleDelete(p)}>
                  <Trash2 size={16} aria-hidden="true" /> Eliminar
                </button>
              </div>
            </article>
          )
        })}
      </div>

      {totalPages > 1 && (
        <div className={promo.paginacion}>
          <button type="button" className={promo.accion} disabled={page <= 1} onClick={() => setPage((pg) => Math.max(1, pg - 1))}>
            ← Anterior
          </button>
          <span>{page} / {totalPages}</span>
          <button type="button" className={promo.accion} disabled={page >= totalPages} onClick={() => setPage((pg) => pg + 1)}>
            Siguiente →
          </button>
        </div>
      )}

      {/* ── Modal crear/editar ── */}
      {modal && (
        <div className={`${styles.modalOverlay} ${styles.open}`} onClick={() => !saving && setModal(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560, width: '100%' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {modal === 'create' ? 'Nueva Promoción' : 'Editar Promoción'}
              </h3>
              <button className={styles.modalClose} onClick={() => !saving && setModal(null)}>✕</button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '4px 0' }}>
              <FormRow label="Nombre *">
                <input
                  className={styles.formInput}
                  value={form.name}
                  onChange={(e) => updateForm('name', e.target.value)}
                  placeholder="Ej. Promo junio 20%"
                />
              </FormRow>

              <FormRow label="Descripción">
                <input
                  className={styles.formInput}
                  value={form.description}
                  onChange={(e) => updateForm('description', e.target.value)}
                  placeholder="Opcional"
                />
              </FormRow>

              <FormRow label="Tipo *">
                <select
                  className={styles.formSelect}
                  value={form.promotion_type}
                  onChange={(e) => updateForm('promotion_type', e.target.value)}
                  disabled={modal === 'edit'}
                >
                  <option value="percentage_discount">Descuento porcentual</option>
                  <option value="buy_one_get_one">2×1 (Buy one get one)</option>
                </select>
              </FormRow>

              <FormRow label="Paquete *">
                <select
                  className={styles.formSelect}
                  value={form.package_id}
                  onChange={(e) => updateForm('package_id', e.target.value)}
                >
                  <option value="">Seleccionar paquete</option>
                  {paquetes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.displayName ?? p.name ?? `#${p.id}`}
                    </option>
                  ))}
                </select>
              </FormRow>

              {isBogo && (
                <FormRow label="Paquete bonus *">
                  <select
                    className={styles.formSelect}
                    value={form.bonus_package_id}
                    onChange={(e) => updateForm('bonus_package_id', e.target.value)}
                  >
                    <option value="">Seleccionar paquete bonus</option>
                    {paquetes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.displayName ?? p.name ?? `#${p.id}`}
                      </option>
                    ))}
                  </select>
                </FormRow>
              )}

              {isPercent && (
                <>
                  <FormRow label="Descuento % (1–99) *">
                    <input
                      className={styles.formInput}
                      type="number"
                      min={1}
                      max={99}
                      value={form.discount_percent}
                      onChange={(e) => updateForm('discount_percent', e.target.value)}
                      placeholder="Ej. 20"
                    />
                  </FormRow>
                  <FormRow label="Precio mínimo final (MXN)">
                    <input
                      className={styles.formInput}
                      type="number"
                      min={1}
                      value={form.minimum_final_price_mxn}
                      onChange={(e) => updateForm('minimum_final_price_mxn', e.target.value)}
                      placeholder="1"
                    />
                  </FormRow>
                </>
              )}

              <FormRow label="Límite de usos">
                <input
                  className={styles.formInput}
                  type="number"
                  min={1}
                  value={form.usage_limit}
                  onChange={(e) => updateForm('usage_limit', e.target.value)}
                  placeholder="Sin límite"
                />
              </FormRow>

              <FormRow label="Inicio *">
                <input
                  className={styles.formInput}
                  type="datetime-local"
                  value={form.starts_at}
                  onChange={(e) => updateForm('starts_at', e.target.value)}
                />
              </FormRow>

              <FormRow label="Fin *">
                <input
                  className={styles.formInput}
                  type="datetime-local"
                  value={form.ends_at}
                  onChange={(e) => updateForm('ends_at', e.target.value)}
                />
              </FormRow>

              <div>
                <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted, #A69A93)' }}>Canales</div>
                <div style={{ display: 'flex', gap: 16 }}>
                  {[
                    { key: 'applies_online', label: 'Online' },
                    { key: 'applies_admin', label: 'Admin' },
                    { key: 'applies_pos', label: 'POS' },
                  ].map(({ key, label }) => (
                    <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(form[key])}
                        onChange={(e) => updateForm(key, e.target.checked)}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={Boolean(form.is_active)}
                  onChange={(e) => updateForm('is_active', e.target.checked)}
                />
                Activa al crear
              </label>
            </div>

            {formError && (
              <div style={{ marginTop: 12, padding: '8px 12px', background: 'rgba(239,68,68,0.08)', borderRadius: 8, color: '#dc2626', fontSize: 13 }}>
                {formError}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
              <button className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setModal(null)} disabled={saving}>
                Cancelar
              </button>
              <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleSave} disabled={saving}>
                {saving ? 'Guardando...' : modal === 'create' ? 'Crear Promoción' : 'Guardar Cambios'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Modal redenciones ── */}
      {redemptionsModal && (
        <div className={`${styles.modalOverlay} ${styles.open}`} onClick={() => setRedemptionsModal(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()} style={{ maxWidth: 700, width: '100%' }}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Redenciones: {redemptionsModal.name}</h3>
              <button className={styles.modalClose} onClick={() => setRedemptionsModal(null)}>✕</button>
            </div>

            {redemptionsLoading && <div style={{ padding: 16, color: 'var(--text-muted, #A69A93)', fontSize: 14 }}>Cargando...</div>}
            {!redemptionsLoading && redemptions.length === 0 && (
              <div style={{ padding: 16, color: 'var(--text-muted, #A69A93)', fontSize: 14 }}>Sin redenciones.</div>
            )}

            {redemptions.length > 0 && (() => {
              const promoStart = redemptionsModal?.startsAt ? new Date(redemptionsModal.startsAt) : null
              const promoEnd   = redemptionsModal?.endsAt   ? new Date(redemptionsModal.endsAt)   : null
              const filtered = redemptions.filter(r => {
                if (!r.appliedAt) return false
                const d = new Date(r.appliedAt)
                if (promoStart && d < promoStart) return false
                if (promoEnd   && d > promoEnd)   return false
                return true
              })
              if (filtered.length === 0) return (
                <div style={{ padding: 16, color: 'var(--text-muted, #A69A93)', fontSize: 14 }}>Sin redenciones en el período de esta promoción.</div>
              )
              return (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, marginTop: 8 }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border, rgba(0,0,0,0.08))' }}>
                      {['ID', 'Canal', 'Estado', 'Tipo', 'Original', 'Descuento', 'Final', 'Aplicado'].map((h) => (
                        <th key={h} style={{ padding: '6px 8px', textAlign: 'left', fontWeight: 600, color: 'var(--text-muted, #A69A93)' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => (
                      <tr key={r.id} style={{ borderBottom: '1px solid var(--border, rgba(0,0,0,0.05))' }}>
                        <td style={{ padding: '6px 8px' }}>{r.id}</td>
                        <td style={{ padding: '6px 8px' }}>{r.channel ?? '—'}</td>
                        <td style={{ padding: '6px 8px' }}>{r.status ?? '—'}</td>
                        <td style={{ padding: '6px 8px' }}>{r.promotionTypeSnapshot ?? '—'}</td>
                        <td style={{ padding: '6px 8px' }}>{r.originalPriceMxn != null ? `$${Number(r.originalPriceMxn).toLocaleString('es-MX')}` : '—'}</td>
                        <td style={{ padding: '6px 8px' }}>{r.discountMxn != null ? `-$${Number(r.discountMxn).toLocaleString('es-MX')}` : '—'}</td>
                        <td style={{ padding: '6px 8px' }}>{r.finalPriceMxn != null ? `$${Number(r.finalPriceMxn).toLocaleString('es-MX')}` : '—'}</td>
                        <td style={{ padding: '6px 8px' }}>{formatDate(r.appliedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            })()}
          </div>
        </div>
      )}
    </div>
  )
}

function FormRow({ label, children }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted, #A69A93)' }}>{label}</label>
      {children}
    </div>
  )
}
