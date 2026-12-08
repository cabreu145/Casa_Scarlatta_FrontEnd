import { useNavigate } from 'react-router-dom'
import MotionButton from '@/components/ui/MotionButton'
import { useEffectiveSiteConfiguration } from '@/hooks/useSiteConfiguration'
import { contenidoDePagina, urlMedia } from '@/features/sitioWeb/contenidoSitio'
import styles from './DisciplinasSection.module.css'

function buildCloudinarySrcset(url, widths) {
  if (!url?.includes('res.cloudinary.com')) return undefined
  return widths.map(w => `${url.replace(/\/w_\d+,/, `/w_${w},`)} ${w}w`).join(', ')
}

export default function DisciplinasSection() {
  const navigate = useNavigate()
  const cfg = useEffectiveSiteConfiguration()
  const textos = contenidoDePagina(cfg.config, 'inicio').disciplinas

  const disciplinas = [
    {
      key: 'stride',
      logo: urlMedia(textos.stryde.logo),
      logoAlt: 'STRYDE X',
      subtexto: textos.stryde.subtexto,
      ruta: '/clases?tipo=Stride',
      rutaInfo: '/stryde-x',
      img: cfg.get('imagenStryde'),
      alt: 'Sala Stride — treadmills con iluminación LED roja',
    },
    {
      key: 'slow',
      logo: urlMedia(textos.slow.logo),
      logoAlt: 'slow.',
      subtexto: textos.slow.subtexto,
      ruta: '/clases?tipo=Slow',
      rutaInfo: '/slow',
      img: cfg.get('imagenSlow'),
      alt: 'Sala Slow — pilates y movimiento consciente',
    },
  ]

  return (
    <section className={styles.wrapper}>
      <div className={styles.intro}>
        <h2 className={styles.introTitle}>
          {String(textos.titulo).split('\n').map((linea, i, todas) => (
            <span key={i}>{linea}{i < todas.length - 1 && <br />}</span>
          ))}
        </h2>
        <p className={styles.introSub}>{textos.subtitulo}</p>
      </div>
      <div className={styles.cardsRow}>
        {disciplinas.map(({ key, logo, logoAlt, subtexto, ruta, rutaInfo, img, alt }) => (
          <div
            key={key}
            className={styles.card}
            onClick={() => navigate(ruta)}
            role="link"
            tabIndex={0}
            onKeyDown={e => e.key === 'Enter' && navigate(ruta)}
            aria-label={`Conocer más sobre ${logoAlt} — ${subtexto}`}
          >
            <img
              src={img}
              srcSet={buildCloudinarySrcset(img, [412, 768, 1335])}
              sizes="(max-width: 768px) 100vw, 50vw"
              alt={alt}
              className={styles.cardImg}
              loading="eager"
              fetchPriority="high"
            />
            <div className={styles.cardOverlay} aria-hidden="true" />
            <div className={styles.cardMotionBtn} onClick={e => { e.stopPropagation(); navigate(rutaInfo) }}>
              <MotionButton label={textos.boton} onClick={() => navigate(rutaInfo)} />
            </div>
            <div className={styles.cardContent}>
              <span className={styles.cardSub}>{subtexto}</span>
              <img
                src={logo}
                alt={logoAlt}
                width={360}
                height={240}
                className={styles.cardLogo}
                draggable="false"
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
