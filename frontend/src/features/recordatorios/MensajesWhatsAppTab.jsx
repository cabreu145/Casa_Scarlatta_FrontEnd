import { useQuery } from '@tanstack/react-query'
import { listReminderTemplates } from '@/services/teamApiService'
import { PlantillasEditor } from './RecordatoriosSection'
import styles from '@/features/equipo/PagoEquipo.module.css'

/** Configuración › Mensajes: las plantillas de WhatsApp que usa Recordatorios (como «Mensajes» en Barberclub). */
export default function MensajesWhatsAppTab() {
  const templatesQuery = useQuery({ queryKey: ['reminders', 'templates'], queryFn: listReminderTemplates })
  return (
    <section className={styles.card} style={{ display: 'grid', gap: 12 }}>
      <div>
        <div className={styles.name}>Plantillas de WhatsApp</div>
        <p className={styles.muted} style={{ margin: '4px 0 0' }}>
          Son los mensajes que recepción usa en Recordatorios. Escribe variables como {'{nombre}'} o {'{clase}'} y se llenan solas con los datos de cada persona.
        </p>
      </div>
      {templatesQuery.isLoading && <div className={styles.muted}>Cargando plantillas…</div>}
      {templatesQuery.isError && <div className={styles.muted}>No se pudieron cargar las plantillas. Recarga la página para intentarlo de nuevo.</div>}
      {templatesQuery.data && <PlantillasEditor templates={templatesQuery.data} />}
    </section>
  )
}
