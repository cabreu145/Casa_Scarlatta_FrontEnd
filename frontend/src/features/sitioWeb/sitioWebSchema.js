// Qué se puede editar en cada página pública, en el mismo orden en que se ve en el sitio.
// Cada campo apunta (`path`) al lugar real donde se guarda en la configuración del sitio.
//
// type:
//   'text'        una línea
//   'textarea'    texto largo (Enter = salto de línea)
//   'image'       foto: URL + subir + vista previa
//   'slidesHero'  carrusel del inicio (fotos, videos subidos o YouTube; máx. 6)
//   'listaMedia'  carrusel de fotos/videos (máx. 8)
//   'footer' / 'terminos'   editores completos ya existentes
//
// `guarda` = llaves de primer nivel que publica el botón «Guardar» de esa página.

export const PAGINAS_SITIO = [
  {
    id: 'inicio',
    label: 'Inicio',
    ruta: '/',
    descripcion: 'La primera página que ve tu cliente: banner, disciplinas, paquetes y equipo.',
    guarda: ['carouselHero', 'imagenStryde', 'imagenSlow', 'imagenCoachesBanner'],
    paginas: ['inicio'],
    bloques: [
      {
        key: 'hero',
        label: 'Banner principal',
        hint: 'Fotos o videos que pasan solos al abrir la página, con el nombre y el botón encima.',
        campos: [
          { path: ['carouselHero'], label: 'Fotos y videos del banner', type: 'slidesHero' },
          { path: ['pages', 'inicio', 'hero', 'marcaLinea1'], label: 'Nombre — primera línea', type: 'text' },
          { path: ['pages', 'inicio', 'hero', 'marcaLinea2'], label: 'Nombre — segunda línea', type: 'text' },
          { path: ['pages', 'inicio', 'hero', 'lema'], label: 'Frase debajo del nombre', type: 'text' },
          { path: ['pages', 'inicio', 'hero', 'boton'], label: 'Texto del botón', type: 'text' },
        ],
      },
      {
        key: 'disciplinas',
        label: 'Disciplinas (Stryde X y Slow)',
        hint: 'Las dos tarjetas grandes debajo del banner. Al tocarlas llevan a reservar esa disciplina.',
        campos: [
          { path: ['pages', 'inicio', 'disciplinas', 'titulo'], label: 'Título', type: 'textarea', rows: 2, hint: 'Usa Enter para partir el título en dos líneas.' },
          { path: ['pages', 'inicio', 'disciplinas', 'subtitulo'], label: 'Subtítulo', type: 'text' },
          { path: ['pages', 'inicio', 'disciplinas', 'boton'], label: 'Texto del botón de las tarjetas', type: 'text' },
          { grupo: 'Tarjeta Stryde X' },
          { path: ['imagenStryde'], label: 'Foto de fondo', type: 'image', campoSubida: 'imagenStryde' },
          { path: ['pages', 'inicio', 'disciplinas', 'stryde', 'logo'], label: 'Logo', type: 'image', campoSubida: 'logoStryde' },
          { path: ['pages', 'inicio', 'disciplinas', 'stryde', 'subtexto'], label: 'Frase arriba del logo', type: 'text' },
          { grupo: 'Tarjeta Slow' },
          { path: ['imagenSlow'], label: 'Foto de fondo', type: 'image', campoSubida: 'imagenSlow' },
          { path: ['pages', 'inicio', 'disciplinas', 'slow', 'logo'], label: 'Logo', type: 'image', campoSubida: 'logoSlow' },
          { path: ['pages', 'inicio', 'disciplinas', 'slow', 'subtexto'], label: 'Frase arriba del logo', type: 'text' },
        ],
      },
      {
        key: 'paquetes',
        label: 'Paquetes',
        hint: 'Encabezado de la sección de precios. Los paquetes y sus precios se cambian en «Paquetes».',
        campos: [
          { path: ['pages', 'inicio', 'paquetes', 'etiqueta'], label: 'Etiqueta pequeña', type: 'text' },
          { path: ['pages', 'inicio', 'paquetes', 'titulo'], label: 'Título', type: 'text' },
          { path: ['pages', 'inicio', 'paquetes', 'subtitulo'], label: 'Subtítulo', type: 'textarea', rows: 2 },
          { path: ['pages', 'inicio', 'paquetes', 'textoEnlace'], label: 'Texto antes del enlace', type: 'text' },
          { path: ['pages', 'inicio', 'paquetes', 'enlace'], label: 'Texto del enlace', type: 'text' },
        ],
      },
      {
        key: 'equipo',
        label: 'Conoce a nuestro equipo',
        hint: 'Banner al final de la página que lleva a «Nosotros».',
        campos: [
          { path: ['imagenCoachesBanner'], label: 'Foto de fondo', type: 'image', campoSubida: 'imagenCoachesBanner' },
          { path: ['pages', 'inicio', 'equipo', 'titulo'], label: 'Título', type: 'text' },
          { path: ['pages', 'inicio', 'equipo', 'subtitulo'], label: 'Subtítulo', type: 'textarea', rows: 2 },
          { path: ['pages', 'inicio', 'equipo', 'boton'], label: 'Texto del botón', type: 'text' },
        ],
      },
    ],
  },
  {
    id: 'suet',
    label: 'Stryde X',
    ruta: '/stryde-x',
    descripcion: 'Página de la disciplina Stryde X: portada, números, concepto, metodología y más.',
    editorPagina: 'suet',
  },
  {
    id: 'flow',
    label: 'Slow',
    ruta: '/slow',
    descripcion: 'Página de la disciplina Slow: portada, números, concepto, metodología y más.',
    editorPagina: 'flow',
  },
  {
    id: 'yoga',
    label: 'Yoga',
    ruta: '/yoga',
    descripcion: 'Página de Yoga: portada, números, concepto, metodología y más.',
    editorPagina: 'yoga',
  },
  {
    id: 'nosotros',
    label: 'Nosotros',
    ruta: '/nosotros',
    descripcion: 'Historia del estudio, reglamento y encabezado de la lista de coaches.',
    guarda: ['carouselNosotros', 'nosotrosTexto1', 'nosotrosTexto2', 'nosotrosReglamento'],
    paginas: ['nosotros'],
    bloques: [
      {
        key: 'historia',
        label: 'Historia',
        hint: 'Carrusel a la izquierda y texto a la derecha, al inicio de la página.',
        campos: [
          { path: ['carouselNosotros'], label: 'Fotos y videos del carrusel', type: 'listaMedia', max: 8 },
          { path: ['nosotrosTexto1'], label: 'Título', type: 'textarea', rows: 2 },
          { path: ['nosotrosTexto2'], label: 'Texto', type: 'textarea', rows: 5 },
        ],
      },
      {
        key: 'reglamento',
        label: 'Reglamento',
        hint: 'Si dejas el reglamento vacío, esta sección no se muestra.',
        campos: [
          { path: ['pages', 'nosotros', 'reglamento', 'etiqueta'], label: 'Etiqueta pequeña', type: 'text' },
          { path: ['pages', 'nosotros', 'reglamento', 'titulo'], label: 'Título', type: 'text' },
          { path: ['nosotrosReglamento'], label: 'Reglamento', type: 'textarea', rows: 8, placeholder: 'Escribe aquí el reglamento del estudio…' },
        ],
      },
      {
        key: 'coaches',
        label: 'Coaches',
        hint: 'Encabezado de la lista de coaches. Las fotos, nombres y biografías se cambian en «Coaches».',
        campos: [
          { path: ['pages', 'nosotros', 'coaches', 'etiqueta'], label: 'Etiqueta pequeña', type: 'text' },
          { path: ['pages', 'nosotros', 'coaches', 'titulo'], label: 'Título', type: 'text' },
        ],
      },
    ],
  },
  {
    id: 'contacto',
    label: 'Contacto',
    ruta: '/contacto',
    descripcion: 'Redes, teléfono y dirección; también el pie de página y los términos y condiciones.',
    guarda: ['telefono', 'whatsapp', 'instagram', 'instagramHandle', 'direccion', 'nombreEstudio', 'ciudad', 'footer'],
    paginas: ['contacto', 'terminos'],
    bloques: [
      {
        key: 'encabezado',
        label: 'Encabezado',
        campos: [
          { path: ['pages', 'contacto', 'titulo'], label: 'Título', type: 'text' },
          { path: ['pages', 'contacto', 'subtitulo'], label: 'Subtítulo', type: 'text' },
        ],
      },
      {
        key: 'redes',
        label: 'Instagram y WhatsApp',
        campos: [
          { path: ['instagramHandle'], label: 'Usuario de Instagram', type: 'text', placeholder: '@casa.scarlatta' },
          { path: ['instagram'], label: 'Enlace de Instagram', type: 'text', placeholder: 'https://www.instagram.com/…', hint: 'Debe empezar con https://' },
          { path: ['telefono'], label: 'Teléfono que se muestra', type: 'text', placeholder: '+52 999 000 0000' },
          { path: ['whatsapp'], label: 'Número de WhatsApp (solo números)', type: 'text', placeholder: '529990000000', hint: 'Con lada del país, sin espacios ni signos. Si lo dejas vacío, el botón llama al teléfono.' },
        ],
      },
      {
        key: 'ubicacion',
        label: 'Ubicación',
        campos: [
          { path: ['pages', 'contacto', 'ubicacionTitulo'], label: 'Título', type: 'text' },
          { path: ['direccion'], label: 'Dirección', type: 'textarea', rows: 2 },
        ],
      },
      {
        key: 'footer',
        label: 'Pie de página',
        hint: 'Se ve al final de todas las páginas: logo, horarios, enlaces, redes y contacto.',
        campos: [{ path: ['footer'], type: 'footer' }],
      },
      {
        key: 'terminos',
        label: 'Términos y condiciones',
        hint: 'Página que se abre desde el pie de página.',
        campos: [{ path: ['pages', 'terminos'], type: 'terminos' }],
      },
      {
        key: 'estudio',
        label: 'Datos del estudio',
        hint: 'No se ven en la página: aparecen en el encabezado de los PDFs y reportes.',
        campos: [
          { path: ['nombreEstudio'], label: 'Nombre del estudio', type: 'text' },
          { path: ['ciudad'], label: 'Ciudad', type: 'text' },
        ],
      },
    ],
  },
]
