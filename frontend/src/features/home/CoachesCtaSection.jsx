import { useNavigate } from 'react-router-dom'
import MotionButton from '@/components/ui/MotionButton'
import { useEffectiveSiteConfiguration } from '@/hooks/useSiteConfiguration'
import { contenidoDePagina } from '@/features/sitioWeb/contenidoSitio'
import styles from './CoachesCtaSection.module.css'

export default function CoachesCtaSection() {
  const navigate = useNavigate()
  const cfg = useEffectiveSiteConfiguration()
  const textos = contenidoDePagina(cfg.config, 'inicio').equipo

  return (
    <section className={styles.section}>
      <img
        src={cfg.get('imagenCoachesBanner')}
        alt="Equipo de instructores Casa Scarlatta"
        className={styles.bg}
        loading="lazy"
      />
      <div className={styles.overlay} aria-hidden="true" />
      <div className={styles.content}>
        <h2 className={styles.title}>{textos.titulo}</h2>
        <p className={styles.subtitle}>{textos.subtitulo}</p>
        <MotionButton label={textos.boton} onClick={() => navigate('/nosotros')} />
      </div>
    </section>
  )
}
