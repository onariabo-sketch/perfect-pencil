/**
 * Spanish (Chile) UI strings. Default locale.
 * All user-facing text lives in locale files so dialects and registers
 * (formal / intermediate / informal) can be added later.
 */
export const esCL = {
  app: {
    name: 'Perfect Pencil',
    screenVault: 'Bóveda de Transmutación',
  },
  disciplines: {
    manga: 'Manga',
    webtoon: 'Webtoon',
    comic: 'Cómic',
    manhua: 'Manhua',
    storyboard: 'Storyboard',
  },
  library: {
    title: 'Biblioteca',
    back: 'Biblioteca',
    newProject: 'Nuevo proyecto',
    nameLabel: 'Nombre',
    namePlaceholder: 'Nombre de la obra',
    disciplineLabel: 'Disciplina',
    create: 'Crear',
    cancel: 'Cancelar',
    open: 'Abrir',
    rename: 'Renombrar',
    save: 'Guardar',
    delete: 'Borrar',
    deleteConfirm: '¿Borrar «{name}»? Esta acción no se puede deshacer.',
    deleteConfirmAction: 'Sí, borrar',
    empty: 'Todavía no hay proyectos. Crea uno para empezar.',
    updated: 'Modificado {date}',
    loadError: 'No se pudo acceder al almacenamiento local del navegador.',
    projectActions: 'Acciones de {name}',
  },
  source: {
    label: 'Texto fuente',
    engineLabel: 'Motor',
    engines: {
      cinematic: 'Cinematográfico',
      dramaticCurve: 'Curva Dramática',
    },
    placeholder: {
      cinematic:
        'Pega o escribe aquí tu guion.\n\nINT. ESTACIÓN DE METRO - NOCHE\n\nUn tren se detiene. MARA baja sola.\n\nMARA\n¿Hay alguien?',
      dramaticCurve:
        'Pega o escribe aquí tu guion o tus notas, aunque estén desordenadas.\n\nCada idea, escena o momento importante puede ir en su propio párrafo.',
    },
    importTxt: 'Importar .txt',
    saving: 'Guardando…',
    saved: 'Guardado',
    saveError: 'No se pudo guardar',
    replacePrompt: 'Este proyecto ya tiene texto. ¿Reemplazarlo por «{file}»?',
    replace: 'Reemplazar',
    cancel: 'Cancelar',
    errors: {
      notText: 'Solo se pueden importar archivos .txt.',
      tooLarge: 'El archivo supera 1 MB.',
      readFailed: 'No se pudo leer el archivo.',
    },
  },
  layout: {
    selectorLabel: 'Modo de trabajo',
    modes: {
      pcOnly: 'PC solo',
      pcWithScreenlessTablet: 'PC + tableta sin pantalla',
      tabletOnly: 'Tablet sola',
    },
  },
  panels: {
    left: 'Árbol',
    right: 'Inspector y Tantō',
    open: 'Abrir panel',
    close: 'Cerrar panel',
    emptyLeft: 'Aquí aparecerán las escenas y planos del proyecto.',
    emptyRight: 'Aquí aparecerán las propiedades y las observaciones del Tantō.',
  },
  canvas: {
    empty: 'Lienzo',
  },
  unsupportedDevice: {
    title: 'Perfect Pencil es para tablet o computador',
    body: 'Esta pantalla es demasiado pequeña para trabajar con precisión. Abre Perfect Pencil en una tablet o en un computador.',
  },
} as const;

type Widen<T> = { [K in keyof T]: T[K] extends string ? string : Widen<T[K]> };

/** Shape every locale must follow. */
export type Messages = Widen<typeof esCL>;
