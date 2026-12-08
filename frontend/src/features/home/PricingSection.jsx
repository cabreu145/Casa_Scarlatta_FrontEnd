import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { usePaquetesStore } from '@/stores/paquetesStore'
import { useAuth } from '@/context/AuthContext'
import { useEffectiveSiteConfiguration } from '@/hooks/useSiteConfiguration'
import { contenidoDePagina } from '@/features/sitioWeb/contenidoSitio'
import { getMembershipPackagesApi } from '@/services/membershipPackagesApiService'
import {
  formatPackagePriceLabel,
  formatPackageCreditsLabel,
  formatPackageShareabilityLabel,
  formatPackageValidityLabel,
  getPackageBenefits,
  getPackageCredits,
  getPackageDisplayName,
} from '@/utils/packageDisplay'
import {
  buildPackagePurchaseRedirect,
  savePendingPackagePurchaseIntent,
} from '@/utils/packagePurchaseIntent'

const useApiPackages =
  import.meta.env.VITE_USE_API_AUTH === 'true' ||
  import.meta.env.VITE_USE_API_CLASSES === 'true' ||
  import.meta.env.VITE_USE_API_RESERVATIONS === 'true' ||
  import.meta.env.VITE_USE_API_WAITLIST === 'true'

function buildPackageBenefits(pkg) {
  const benefits = getPackageBenefits(pkg)
  if (benefits.length) return benefits

  const credits = getPackageCredits(pkg)
  const creditsDisplay = credits >= 450 ? '∞' : credits
  const fallback = [credits > 0 ? `${creditsDisplay} ${credits === 1 ? 'clase' : credits >= 450 ? 'clases ilimitadas' : 'clases'}` : 'Paquete finito']
  const validity = formatPackageValidityLabel(pkg)
  if (validity) fallback.push(validity)
  const shareable = formatPackageShareabilityLabel(pkg)
  if (shareable) fallback.push(shareable)
  if (pkg?.descripcion) fallback.push(pkg.descripcion)
  return fallback.filter(Boolean)
}

export default function PricingSection() {
  const fallbackPackages = usePaquetesStore((state) => state.paquetes)
  const sitio = useEffectiveSiteConfiguration()
  const textos = contenidoDePagina(sitio.config, 'inicio').paquetes
  const { usuario, isAuthenticated, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [apiPackages, setApiPackages] = useState([])
  const [isApiLoading, setIsApiLoading] = useState(false)
  const [apiError, setApiError] = useState('')

  useEffect(() => {
    if (!useApiPackages) return
    let active = true

    setIsApiLoading(true)
    setApiError('')

    getMembershipPackagesApi()
      .then((items) => {
        if (!active) return
        setApiPackages(items)
      })
      .catch((err) => {
        if (!active) return
        setApiPackages([])
        setApiError(err?.message ?? 'No se pudo cargar catálogo de paquetes')
      })
      .finally(() => {
        if (active) setIsApiLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const paquetes = useMemo(() => {
    const source = useApiPackages ? apiPackages : fallbackPackages
    return source.filter((pkg) => !/\(interno\)/i.test(pkg?.nombre ?? pkg?.name ?? ''))
  }, [apiPackages, fallbackPackages])

  const handleOpenPayments = () => {
    const redirect = buildPackagePurchaseRedirect(null)
    if (!isAuthenticated) {
      navigate(`/login?redirect=${encodeURIComponent(redirect)}`)
      return
    }
    if (usuario?.rol !== 'cliente') {
      toast.error('Inicia sesión con una cuenta de cliente para comprar paquetes.')
      return
    }
    navigate(redirect)
  }

  const handleComprar = (pkg, { noPromo = false } = {}) => {
    if (authLoading) {
      toast.error('Espera a que cargue tu sesión.')
      return
    }

    const packageId = pkg?.id ?? null
    const base = buildPackagePurchaseRedirect(packageId)
    const redirect = noPromo ? `${base}&noPromo=true` : base

    if (!isAuthenticated) {
      savePendingPackagePurchaseIntent(packageId)
      navigate(`/login?redirect=${encodeURIComponent(redirect)}`)
      return
    }

    if (usuario?.rol !== 'cliente') {
      toast.error('Inicia sesión con una cuenta de cliente para comprar paquetes.')
      return
    }

    navigate(redirect)
  }

  return (
    <section id="membresias" className="relative overflow-hidden bg-gradient-to-br from-[#FAF5F2] via-[#F5EDE8] to-[#EFE3DC] py-28">
      <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 h-[600px] w-[600px] rounded-full bg-[radial-gradient(circle,rgba(194,107,122,0.09)_0%,transparent_70%)]" />

      <div className="relative mx-auto max-w-6xl px-5 sm:px-6">
        <div className="mb-16 flex flex-col items-center gap-4 text-center">
          <span className="inline-flex items-center gap-3 font-sans text-[10px] font-semibold uppercase tracking-[0.3em] text-[#B8947E]">
            <span className="h-px w-6 bg-gradient-to-r from-transparent to-[#C9A28C]" aria-hidden="true" />
            {textos.etiqueta}
            <span className="h-px w-6 bg-gradient-to-l from-transparent to-[#C9A28C]" aria-hidden="true" />
          </span>
          <h2 className="font-sans text-[clamp(28px,4vw,44px)] font-light uppercase leading-tight tracking-[0.18em] text-[#5A1520]">
            {textos.titulo}
          </h2>
          <p className="max-w-md font-sans text-[15px] font-light leading-relaxed text-[#8E7468]">
            {textos.subtitulo}
          </p>
        </div>

        {useApiPackages && isApiLoading && (
          <div className="mb-10 text-center text-sm text-[#7A6560]">
            Cargando catálogo de paquetes...
          </div>
        )}

        {useApiPackages && apiError && (
          <div className="mb-10 text-center text-sm text-[#B42318]">
            {apiError}
          </div>
        )}

        <div className="grid grid-cols-1 items-stretch gap-7 pt-3 sm:grid-cols-2 lg:grid-cols-3">
          {paquetes.map((p) => (
            <PaqueteCard
              key={p.id}
              p={p}
              onComprar={() => handleComprar(p)}
              onComprarSinPromo={() => handleComprar(p, { noPromo: true })}
            />
          ))}
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-center gap-3">
          <p className="text-sm font-light text-[#A08878]">{textos.textoEnlace}</p>
          <button
            type="button"
            className="inline-flex min-h-[44px] items-center text-sm text-[#7B1E22] underline decoration-[rgba(123,31,46,0.3)] underline-offset-[5px] transition-all hover:decoration-[#7B1E22] hover:opacity-80"
            onClick={handleOpenPayments}
          >
            {textos.enlace}
          </button>
        </div>
        <div className="mt-1 flex justify-center">
          <button
            type="button"
            className="inline-flex min-h-[44px] items-center text-xs text-[#A08878] underline underline-offset-4 transition-opacity hover:opacity-70"
            onClick={() => navigate('/terminos-y-condiciones')}
          >
            Términos y condiciones
          </button>
        </div>
      </div>
    </section>
  )
}

/* ── helpers de promoción ── */

function getActivePromoMeta(activePromo) {
  if (!activePromo) return null
  const badge = activePromo.badgeLabel || null
  if (!badge) return null
  if (activePromo.type === 'buy_one_get_one') {
    return {
      badge,
      color: 'from-[#4E6855] to-[#354A3A]',
      textColor: '#fff',
      glowColor: 'rgba(78,104,85,0.35)',
    }
  }
  return {
    badge,
    color: 'from-[#C8A24B] to-[#A07830]',
    textColor: '#fff',
    glowColor: 'rgba(200,162,75,0.35)',
  }
}

function getPromoMeta(promo) {
  if (!promo) return null
  const tipo = promo.tipo ?? ''
  if (tipo === 'porcentaje' && promo.valor) {
    return {
      badge: `${promo.valor}% OFF`,
      color: 'from-[#C8A24B] to-[#A07830]',
      textColor: '#fff',
      glowColor: 'rgba(200,162,75,0.35)',
    }
  }
  if (tipo === '2x1') {
    return {
      badge: '2 × 1',
      color: 'from-[#4E6855] to-[#354A3A]',
      textColor: '#fff',
      glowColor: 'rgba(78,104,85,0.35)',
    }
  }
  if (tipo === '3x2') {
    return {
      badge: '3 × 2',
      color: 'from-[#4E6855] to-[#354A3A]',
      textColor: '#fff',
      glowColor: 'rgba(78,104,85,0.35)',
    }
  }
  if (tipo === 'clases_gratis' && promo.valor) {
    return {
      badge: `+${promo.valor} gratis`,
      color: 'from-[#5B7BAA] to-[#3D5A80]',
      textColor: '#fff',
      glowColor: 'rgba(91,123,170,0.35)',
    }
  }
  if (tipo === 'monto' && promo.valor) {
    return {
      badge: `−$${promo.valor}`,
      color: 'from-[#C8A24B] to-[#A07830]',
      textColor: '#fff',
      glowColor: 'rgba(200,162,75,0.35)',
    }
  }
  if (promo.etiqueta) {
    return {
      badge: promo.etiqueta,
      color: 'from-[#C8A24B] to-[#A07830]',
      textColor: '#fff',
      glowColor: 'rgba(200,162,75,0.35)',
    }
  }
  return null
}

/* ── Banner tira (dorada para % OFF, verde olivo para BOGO) ── */
function PromoBanner({ meta, isBogo }) {
  const bg = isBogo
    ? 'linear-gradient(90deg, #354A3A 0%, #4E6855 35%, #6B8F72 55%, #4E6855 75%, #354A3A 100%)'
    : 'linear-gradient(90deg, #B8892A 0%, #D4A843 35%, #F0CC6A 55%, #D4A843 75%, #B8892A 100%)'
  const border = isBogo ? '1px solid rgba(78,104,85,0.5)' : '1px solid rgba(200,162,75,0.5)'
  return (
    <div
      className="relative z-20 flex items-center justify-center gap-3 overflow-hidden"
      style={{ background: bg, borderBottom: border, padding: '10px 20px' }}
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: 'linear-gradient(105deg, transparent 30%, rgba(255,255,255,0.20) 50%, transparent 70%)' }}
      />
      <span className="text-[13px] font-black uppercase tracking-[0.25em] text-white drop-shadow">
        {meta.badge}
      </span>
      <span className="h-3 w-px bg-white/50" />
      <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-white/85">
        Promoción activa
      </span>
    </div>
  )
}

/* ── Cinta diagonal en esquina (para featured + % OFF) ── */
function CornerRibbon({ badge }) {
  return (
    <div className="pointer-events-none absolute left-0 top-0 z-30 h-[110px] w-[110px] overflow-hidden">
      <div
        className="absolute flex items-center justify-center gap-1 font-black uppercase text-white"
        style={{
          top: 28,
          left: -30,
          width: 138,
          padding: '9px 0',
          fontSize: 12,
          letterSpacing: '0.08em',
          background: 'linear-gradient(90deg, #B8892A, #D4A843, #F0CC6A, #D4A843, #B8892A)',
          transform: 'rotate(-45deg)',
          boxShadow: '0 3px 10px rgba(0,0,0,0.35)',
        }}
      >
        {badge} ⚡
      </div>
    </div>
  )
}

/* ── Callout regalo 2×1 ── */
function BogoCallout() {
  return (
    <div className="z-10 mx-7 mb-2 flex items-center justify-center">
      <span className="text-[28px] leading-none">🎁</span>
    </div>
  )
}

/* ── Pill "Ahorra $X MXN" ── */
function SavingsPill({ amount }) {
  const fmt = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 2 }).format(Number(amount))
  return (
    <div className="z-10 mx-7 mb-2 flex items-center justify-center gap-2 rounded-full px-4 py-[7px]"
      style={{
        background: 'linear-gradient(90deg, #B8892A, #D4A843, #F0CC6A, #D4A843, #B8892A)',
        boxShadow: '0 4px 20px rgba(200,162,75,0.45)',
      }}
    >
      <span className="text-[11px] font-black uppercase tracking-[0.16em] text-white">
        Ahorra ${fmt} MXN
      </span>
    </div>
  )
}

/* ── Barra de confianza inferior ── */
function TrustBar({ featured }) {
  const items = [
    { icon: '🛡️', title: 'Compra segura', sub: 'Tus datos protegidos' },
    { icon: '🪷', title: 'Calidad premium', sub: 'Instructores certificados' },
    { icon: '🔄', title: 'Flexibilidad', sub: 'Usa tus clases cuando quieras' },
  ]
  return (
    <div
      className="z-10 grid grid-cols-3"
      style={{ borderTop: featured ? '1px solid rgba(245,237,232,0.08)' : '1px solid rgba(123,31,46,0.08)' }}
    >
      {items.map((item, i) => (
        <div
          key={item.title}
          className="flex flex-col items-center gap-1 px-2 py-4 text-center"
          style={i < 2 ? { borderRight: featured ? '1px solid rgba(245,237,232,0.08)' : '1px solid rgba(123,31,46,0.08)' } : {}}
        >
          <span className="text-base leading-none">{item.icon}</span>
          <span
            className="text-[8px] font-bold uppercase tracking-[0.12em] leading-tight"
            style={{ color: featured ? 'rgba(240,204,106,0.85)' : '#A07830' }}
          >
            {item.title}
          </span>
          <span
            className="text-[8px] leading-tight"
            style={{ color: featured ? 'rgba(245,237,232,0.40)' : 'rgba(123,31,46,0.4)' }}
          >
            {item.sub}
          </span>
        </div>
      ))}
    </div>
  )
}

function formatMxn(valor) {
  return Number(valor).toLocaleString('es-MX', { maximumFractionDigits: 2 })
}

/** Divide «$150 MXN» en monto y moneda para darles tamaños distintos. */
function PrecioGrande({ label, featured, promo = false }) {
  const texto = String(label ?? '').trim()
  const [, monto = texto, moneda = ''] = texto.match(/^(.*?)\s*(MXN)?$/) ?? []
  const colorMonto = featured ? 'text-[#FBF4EF]' : 'text-[#5A1520]'
  return (
    <span className="flex items-baseline gap-1.5 leading-none">
      <span
        className={`font-sans text-[44px] font-semibold tracking-[-0.03em] ${promo && featured ? '' : colorMonto}`}
        style={promo && featured ? {
          background: 'linear-gradient(135deg, #E8C86A 0%, #F5E09A 45%, #C8A24B 100%)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          backgroundClip: 'text',
        } : undefined}
      >
        {monto}
      </span>
      {moneda && (
        <span className={`font-sans text-xs font-semibold uppercase tracking-[0.16em] ${featured ? 'text-[rgba(245,237,232,0.55)]' : 'text-[rgba(90,21,32,0.45)]'}`}>
          {moneda}
        </span>
      )}
    </span>
  )
}

function PaqueteCard({ p, onComprar, onComprarSinPromo }) {
  const featured = Boolean(p?.destacado)
  const clases = getPackageCredits(p)
  const esUnlimited = clases >= 450
  const benefits = buildPackageBenefits(p)
  const priceLabel = formatPackagePriceLabel(p)
  const shareableLabel = formatPackageShareabilityLabel(p)
  const displayName = getPackageDisplayName(p)

  const activePromo = p?.activePromotion ?? null
  const legacyPromo = p?.promocion ?? p?.promo ?? null
  const promoMeta = getActivePromoMeta(activePromo) ?? getPromoMeta(legacyPromo)

  const isBogo = activePromo?.type === 'buy_one_get_one'
  const precioPromoNum = isBogo
    ? null
    : (activePromo?.finalPriceMxn ?? legacyPromo?.precioPromo ?? legacyPromo?.precio_promo ?? null)
  const promoPriceLabel = precioPromoNum != null ? `$${formatMxn(precioPromoNum)} MXN` : null
  const priceLabelMxn = priceLabel ?? ''

  const remainingCount = activePromo?.remainingCount ?? null
  const isDiscountPromo = !isBogo && !!promoMeta
  const hasSavings = isDiscountPromo && activePromo?.discountMxn != null

  const precioBase = Number(precioPromoNum ?? p?.priceMxn ?? p?.price_mxn ?? p?.precio ?? 0)
  const porClase = !esUnlimited && clases > 1 && precioBase > 0 ? `$${formatMxn(precioBase / clases)} por clase` : null
  const etiquetaClases = esUnlimited ? 'Clases ilimitadas' : clases > 0 ? `${clases} ${clases === 1 ? 'clase' : 'clases'}` : null

  const t = featured
    ? {
        tarjeta: 'bg-[linear-gradient(160deg,#8A2530_0%,#6B1A24_45%,#4A0E14_100%)] text-[#F5EDE8] shadow-[0_2px_4px_rgba(0,0,0,0.08),0_22px_48px_-12px_rgba(92,16,24,0.55)] ring-1 ring-[rgba(240,204,106,0.25)] md:-translate-y-3',
        brillo: 'bg-[radial-gradient(120%_70%_at_100%_0%,rgba(240,204,106,0.16),transparent_60%)]',
        nombre: 'text-[#FBF4EF]',
        chip: 'border-[rgba(245,237,232,0.25)] bg-white/10 text-[rgba(245,237,232,0.85)]',
        sub: 'text-[rgba(245,237,232,0.6)]',
        linea: 'via-[rgba(245,237,232,0.18)]',
        check: 'bg-[rgba(240,204,106,0.18)] text-[#F0CC6A]',
        item: 'text-[rgba(245,237,232,0.85)]',
        boton: 'bg-[#FBF4EF] text-[#6B1A24] hover:bg-white shadow-[0_10px_24px_-10px_rgba(0,0,0,0.45)]',
        secundario: 'border-[rgba(245,237,232,0.35)] text-[rgba(245,237,232,0.75)] hover:border-[#F5EDE8] hover:text-[#F5EDE8]',
      }
    : {
        tarjeta: `bg-white/85 backdrop-blur-md border ${promoMeta ? 'border-[rgba(200,162,75,0.45)]' : 'border-[rgba(194,107,122,0.14)]'} shadow-[0_1px_2px_rgba(0,0,0,0.03),0_18px_40px_-18px_rgba(123,31,46,0.22)] hover:border-[rgba(194,107,122,0.35)]`,
        brillo: 'bg-[radial-gradient(120%_60%_at_100%_0%,rgba(232,164,173,0.16),transparent_60%)]',
        nombre: 'text-[#3D1A20]',
        chip: 'border-[rgba(123,31,46,0.14)] bg-[rgba(245,237,232,0.7)] text-[#7B1E22]',
        sub: 'text-[#9A857D]',
        linea: 'via-[rgba(123,31,46,0.12)]',
        check: 'bg-[rgba(194,107,122,0.14)] text-[#9B2D3C]',
        item: 'text-[#6B5752]',
        boton: 'bg-[#7B1E22] text-[#FBF4EF] hover:bg-[#5A1520] shadow-[0_10px_22px_-12px_rgba(123,31,46,0.7)]',
        secundario: 'border-[rgba(123,31,46,0.3)] text-[#7B5060] hover:border-[#7B1E22] hover:text-[#7B1E22]',
      }

  return (
    <article className={`group relative flex h-full flex-col overflow-hidden rounded-[28px] transition-all duration-300 hover:-translate-y-1.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${t.tarjeta}`}>
      <div className={`pointer-events-none absolute inset-0 ${t.brillo}`} />
      {/* Línea de acento superior */}
      <div className={`pointer-events-none absolute inset-x-8 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent ${featured ? 'via-[#F0CC6A]' : 'via-[#C26B7A]'} to-transparent ${featured ? 'opacity-90' : 'opacity-0 transition-opacity duration-300 group-hover:opacity-100'}`} />

      {promoMeta && isDiscountPromo && featured && <CornerRibbon badge={promoMeta.badge} />}
      {promoMeta && (isBogo || !featured) && <PromoBanner meta={promoMeta} isBogo={isBogo} />}

      <div className="relative z-10 flex flex-1 flex-col px-7 pb-7 pt-8 sm:px-8">
        {/* Encabezado */}
        <div className="flex items-start justify-between gap-3">
          <h3 className={`font-display text-[22px] font-medium leading-tight ${t.nombre}`}>{displayName}</h3>
          {featured && (
            <span className="shrink-0 rounded-full border border-[rgba(240,204,106,0.45)] bg-[rgba(240,204,106,0.14)] px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#F5DC92]">
              Más popular
            </span>
          )}
        </div>
        {etiquetaClases && (
          <span className={`mt-3 inline-flex self-start rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] ${t.chip}`}>
            {etiquetaClases}
          </span>
        )}

        {/* Precio */}
        <div className="mt-7 flex flex-col gap-1.5">
          {promoPriceLabel && (
            <span className={`font-sans text-[13px] line-through ${t.sub}`}>{priceLabelMxn}</span>
          )}
          <PrecioGrande label={promoPriceLabel ?? priceLabelMxn} featured={featured} promo={Boolean(promoPriceLabel)} />
          {/* Siempre ocupa su línea para que los beneficios queden alineados entre tarjetas */}
          <span className={`font-sans text-xs ${t.sub}`} aria-hidden={porClase ? undefined : true}>{porClase ?? ' '}</span>
        </div>

        {isBogo && <BogoCallout />}
        {hasSavings && <div className="mt-4"><SavingsPill amount={activePromo.discountMxn} /></div>}

        <div className={`my-6 h-px bg-gradient-to-r from-transparent ${t.linea} to-transparent`} />

        {/* Beneficios */}
        <ul className="flex flex-1 flex-col gap-3">
          {remainingCount != null && remainingCount > 0 && remainingCount <= 10 && (
            <li className="font-sans text-[13px] font-semibold leading-snug" style={{ color: remainingCount <= 5 ? (featured ? '#ff8a80' : '#C0392B') : (featured ? '#F5C27A' : '#A07830') }}>
              ¡Solo quedan {remainingCount} disponibles!
            </li>
          )}
          {remainingCount === 0 && promoMeta && (
            <li className={`font-sans text-[13px] font-semibold leading-snug ${featured ? 'text-[#ff8a80]' : 'text-[#C0392B]'}`}>
              Promoción agotada
            </li>
          )}
          {[...(shareableLabel ? [shareableLabel] : []), ...benefits].map((b) => (
            <li key={b} className={`font-sans flex items-start gap-3 text-[13.5px] leading-snug ${t.item}`}>
              <span className={`mt-px inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${t.check}`} aria-hidden="true">
                <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.2 5 8.6l4.5-5" /></svg>
              </span>
              {b}
            </li>
          ))}
        </ul>

        {/* Acción */}
        <div className="mt-8 flex flex-col gap-2">
          <button
            type="button"
            onClick={onComprar}
            disabled={promoMeta ? remainingCount === 0 : false}
            className={`font-sans inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full px-6 text-[13px] font-semibold uppercase tracking-[0.14em] transition-all duration-300 hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C26B7A] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 motion-reduce:transition-none ${promoMeta ? 'text-white' : t.boton}`}
            style={promoMeta ? {
              background: isBogo
                ? 'linear-gradient(90deg, #2D4A33, #4E6855, #6B8F72, #4E6855, #2D4A33)'
                : 'linear-gradient(90deg, #B8892A, #D4A843, #F0CC6A, #D4A843, #B8892A)',
              boxShadow: isBogo ? '0 8px 22px -10px rgba(78,104,85,0.7)' : '0 8px 22px -10px rgba(200,162,75,0.7)',
            } : undefined}
          >
            {promoMeta ? 'Comprar ahora' : 'Comprar'}
            <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
          </button>
          {promoMeta && remainingCount === 0 && (
            <button
              type="button"
              onClick={onComprarSinPromo}
              className={`font-sans min-h-[44px] rounded-full border bg-transparent px-6 text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors ${t.secundario}`}
            >
              Precio regular →
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
