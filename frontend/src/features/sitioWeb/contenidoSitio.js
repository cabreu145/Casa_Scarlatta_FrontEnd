// Textos e imágenes editables de las páginas Inicio, Nosotros y Contacto.
// Se guardan en la configuración del sitio dentro de `pages.inicio`, `pages.nosotros` y
// `pages.contacto` (el backend guarda esas llaves tal cual, sin migración).
// Los valores de aquí son los que se ven hoy en el sitio: si nadie edita nada, la página no cambia.
// Las imágenes van en llaves `image` / `logo` para que el adaptador ajuste las rutas /media/.

import { resolveSiteMediaUrl } from '@/adapters/siteConfigurationAdapter'

export const CONTENIDO_DEFAULTS = {
  inicio: {
    hero: {
      marcaLinea1: 'casa',
      marcaLinea2: 'Scarlatta',
      lema: 'Wellness Center',
      boton: 'Reservar',
    },
    disciplinas: {
      titulo: "IT'S NOT JUST\nMOVEMENT",
      subtitulo: "IT'S A CONNECTION",
      boton: 'Conocer más',
      stryde: {
        subtexto: 'Alta intensidad',
        logo: 'https://res.cloudinary.com/dtj8woibw/image/upload/w_800,f_auto,q_auto/v1781472997/STRYDE_X_T_bsgwov.png',
      },
      slow: {
        subtexto: 'Movimiento consciente',
        logo: 'https://res.cloudinary.com/dtj8woibw/image/upload/w_800,f_auto,q_auto/v1781472997/LOGO_SLOW_rvm3cv.png',
      },
    },
    paquetes: {
      etiqueta: 'Membresías',
      titulo: 'Elige tu Paquete',
      subtitulo: 'Elige el plan que mejor se adapte a ti. Sin permanencia.',
      textoEnlace: '¿Prefieres ver tus paquetes activos?',
      enlace: 'Ver todos los paquetes →',
    },
    equipo: {
      titulo: 'Conoce a nuestro equipo',
      subtitulo: 'Instructores certificados, apasionados por el movimiento',
      boton: 'Conócenos',
    },
  },
  nosotros: {
    reglamento: {
      etiqueta: 'Reglamento',
      titulo: 'Nuestras reglas',
    },
    coaches: {
      etiqueta: 'Nuestro equipo',
      titulo: 'COACHES',
    },
  },
  contacto: {
    titulo: 'Contacto',
    subtitulo: 'Puedes contactarnos directamente en:',
    ubicacionTitulo: 'Ubicación',
  },
}

function esObjeto(valor) {
  return Boolean(valor) && typeof valor === 'object' && !Array.isArray(valor)
}

/** Une lo guardado con los predeterminados; un texto vacío vuelve al predeterminado. */
export function combinarContenido(base, guardado) {
  if (!esObjeto(base)) {
    if (guardado === undefined || guardado === null) return base
    if (typeof guardado === 'string' && !guardado.trim() && typeof base === 'string') return base
    return guardado
  }
  const resultado = { ...base }
  Object.keys(base).forEach((llave) => {
    resultado[llave] = combinarContenido(base[llave], esObjeto(guardado) ? guardado[llave] : undefined)
  })
  return resultado
}

/** Contenido listo para pintar de una página (`inicio`, `nosotros` o `contacto`). */
export function contenidoDePagina(config, pagina) {
  return combinarContenido(CONTENIDO_DEFAULTS[pagina] ?? {}, config?.pages?.[pagina])
}

export function urlMedia(valor) {
  return resolveSiteMediaUrl(valor)
}
