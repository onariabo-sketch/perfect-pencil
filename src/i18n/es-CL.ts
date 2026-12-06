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
  storyboard: {
    tabs: {
      text: 'Texto',
      shots: 'Planos',
    },
    tabsLabel: 'Vista del proyecto',
    generate: 'Generar planos',
    regenerate: 'Regenerar planos',
    regeneratePrompt: 'Regenerar reemplaza los planos actuales y los cambios que les hiciste. Podrás deshacerlo.',
    regenerateAction: 'Regenerar',
    cancel: 'Cancelar',
    undo: 'Deshacer',
    needText: 'Escribe o pega el guion en la pestaña Texto para generar los planos.',
    noScenes: 'No se encontraron escenas ni planos en el texto.',
    empty: 'Todavía no hay planos. Genera los planos a partir del texto del guion.',
    summary: '{shots} planos · {duration}',
    scene: 'Escena {n}',
    untitledScene: 'Sin encabezado',
    sceneEmpty: 'Esta escena no tiene planos.',
    addSilent: '+ Silencio',
    addInsert: '+ Inserto',
    shotNumber: 'Plano {n}',
    shotTypeLabel: 'Tipo de plano',
    cameraLabel: 'Cámara',
    durationLabel: 'Duración (s)',
    split: 'Dividir',
    merge: 'Juntar con el siguiente',
    delete: 'Borrar',
    dragHandle: 'Arrastrar para reordenar',
    shotTypes: {
      wide: 'General',
      medium: 'Medio',
      closeUp: 'Primer plano',
      extremeCloseUp: 'Primerísimo primer plano',
      overTheShoulder: 'Sobre el hombro',
    },
    cameras: {
      static: 'Fijo',
      pan: 'Paneo',
      tilt: 'Tilt',
      dolly: 'Dolly',
      zoom: 'Zoom',
    },
    kinds: {
      action: 'Acción',
      dialogue: 'Diálogo',
      silent: 'Plano en silencio',
      insert: 'Plano corte / inserto',
    },
    nodePlaceholder: {
      action: 'Qué ocurre en el plano…',
      silent: 'Qué se ve o se actúa en silencio…',
      insert: 'Detalle o acción paralela…',
    },
    treeEmpty: 'Las escenas aparecerán aquí al generar los planos.',
    treeShots: '{n} planos',
  },
  narrative: {
    tab: 'Curva',
    templateLabel: 'Plantilla',
    generate: 'Generar escenas',
    regenerate: 'Regenerar escenas',
    regeneratePrompt: 'Regenerar reemplaza las escenas actuales, sus tensiones y beats. Podrás deshacerlo.',
    regenerateAction: 'Regenerar',
    noScenes: 'No se encontraron escenas en el texto.',
    needText: 'Escribe o pega tu guion o tus notas en la pestaña Texto para generar las escenas.',
    empty: 'Todavía no hay escenas. Genéralas a partir del texto.',
    summary: '{n} escenas',
    addScene: '+ Escena',
    newSceneTitle: 'Nueva escena',
    sceneNumber: 'Escena {n}',
    titleLabel: 'Título',
    summaryLabel: 'Resumen',
    summaryPlaceholder: 'Qué pasa en esta escena…',
    tensionLabel: 'Tensión',
    beatLabel: 'Beat',
    noBeat: 'Sin beat',
    beatExpected: '{beat} (≈ escena {n})',
    delete: 'Borrar',
    chartLabel: 'Curva de tensión',
    treeEmpty: 'Las escenas aparecerán aquí al generarlas.',
    treeTension: 'tensión {n}',
    templates: {
      threeAct: '3 actos',
      kishotenketsu: 'Kishōtenketsu',
      herosJourney: 'Viaje del Héroe',
      villainsPath: 'Camino del Villano',
      hermitsPath: 'Camino del Ermitaño',
    },
    beats: {
      threeAct: {
        incitingIncident: 'Incidente incitador',
        plotPoint1: 'Primer punto de giro',
        midpoint: 'Punto medio',
        allIsLost: 'Todo está perdido',
        climax: 'Clímax',
      },
      kishotenketsu: {
        ki: 'Ki · presentación',
        sho: 'Shō · desarrollo',
        ten: 'Ten · giro',
        ketsu: 'Ketsu · conclusión',
      },
      herosJourney: {
        ordinaryWorld: 'Mundo ordinario',
        callToAdventure: 'Llamada a la aventura',
        refusal: 'Rechazo de la llamada',
        mentor: 'Encuentro con el mentor',
        threshold: 'Cruce del umbral',
        tests: 'Pruebas, aliados y enemigos',
        approach: 'Acercamiento a la caverna',
        ordeal: 'Prueba suprema',
        reward: 'Recompensa',
        roadBack: 'Camino de regreso',
        resurrection: 'Resurrección',
        returnWithElixir: 'Regreso con el elixir',
      },
      villainsPath: {
        originWound: 'Herida de origen',
        firstTransgression: 'Primera transgresión',
        pointOfNoReturn: 'Punto de no retorno',
        riseToPower: 'Ascenso y poder',
        lossOfHumanity: 'Pérdida de lo último humano',
        downfall: 'Caída',
        consequence: 'Consecuencia',
      },
      hermitsPath: {
        breakWithWorld: 'Ruptura con el mundo',
        isolation: 'Aislamiento',
        discipline: 'Disciplina o entrenamiento',
        innerCrisis: 'Crisis interior',
        revelation: 'Revelación',
        transformedReturn: 'Regreso transformado',
      },
    },
  },
  copilot: {
    name: 'Tantō',
    registerLabel: 'Registro',
    registers: {
      formal: 'Formal',
      intermediate: 'Intermedio',
      informal: 'Informal',
    },
    goTo: 'Ir a la escena',
    goToShot: 'Ir al plano',
    dismiss: 'Descartar',
    none: 'Sin observaciones.',
    waiting: 'Genera planos o escenas para que el Tantō revise la obra.',
    silenced: 'El Tantō está en silencio.',
    summon: 'Llamar al Tantō',
    indicator: 'Tantō: {n} observaciones',
    indicatorOne: 'Tantō: 1 observación',
    messages: {
      flatTension: {
        formal:
          'Las escenas {from} a {to} mantienen una tensión de {range}. El tramo no progresa; conviene introducir un cambio de fuerza o un obstáculo.',
        intermediate:
          'Escenas {from} a {to}: la tensión se queda en {range}. Ese tramo se siente plano; falta algo que lo mueva.',
        informal:
          'Ojo con las escenas {from} a {to}: la tensión no se mueve de {range}. Está plano el tramo, hay que meterle algo que lo remezca.',
      },
      missingBeats: {
        formal: 'Faltan {count} beats de la estructura {template}: {beats}. Sin ellos, el arco queda incompleto.',
        intermediate: 'A la estructura {template} le faltan {count} beats: {beats}.',
        informal: 'Te faltan {count} beats de {template}: {beats}. Así el arco queda cojo.',
      },
      dialogueOverflow: {
        formal:
          'El plano {shot} dura {duration} s, pero su diálogo requiere unos {needed} s. Extienda el plano o divida el diálogo.',
        intermediate:
          'Plano {shot}: el diálogo necesita unos {needed} s y el plano dura {duration} s. Alarga el plano o divide el diálogo.',
        informal:
          'El plano {shot} dura {duration} s y el diálogo pide como {needed} s. No cabe: alárgalo o divide el diálogo.',
      },
      characterGap: {
        formal:
          '{name} no aparece entre las escenas {from} y {to}. Una ausencia tan larga debilita su peso en la historia.',
        intermediate:
          '{name} desaparece entre las escenas {from} y {to}. Es mucho tiempo fuera para un personaje que vuelve.',
        informal: '{name} se pierde de la escena {from} a la {to}. Mucho rato fuera pa’ alguien que después vuelve.',
      },
      characterGone: {
        formal:
          '{name} deja de aparecer después de la escena {last} y no regresa en las {count} escenas restantes. Conviene cerrar su arco o justificar su salida.',
        intermediate:
          '{name} no vuelve a aparecer después de la escena {last} ({count} escenas). Cierra su arco o deja clara su salida.',
        informal:
          '{name} se esfuma después de la escena {last} y no vuelve más. Ciérrale el arco o deja clara su salida.',
      },
    },
  },
  onboarding: {
    welcomeTitle: 'Te damos la bienvenida a Perfect Pencil',
    welcomeBody: [
      'Perfect Pencil no dibuja por ti ni usa obra ajena. Ordena tus ideas, desglosa tu guion y revisa la estructura de tu historia; el arte es tuyo.',
      'En la Bóveda de Transmutación pegas tu guion o tus notas y el motor de tu disciplina los convierte en planos o en una curva de tensión. Todo lo que propone se puede editar y deshacer.',
      'El Tantō es tu editor: critica la obra con precisión, nunca a ti, y se calla si lo descartas varias veces seguidas.',
      'Antes de empezar, responde 6 preguntas cortas para preparar tu estudio. Todo se puede cambiar después en Configuración.',
    ],
    start: 'Empezar',
    back: 'Atrás',
    next: 'Siguiente',
    progress: 'Pregunta {n} de {total}',
    questions: {
      discipline: '¿En qué disciplina trabajas?',
      hardware: '¿Con qué equipo trabajas?',
      experience: '¿Cuánta experiencia tienes?',
      register: '¿Cómo quieres que te hable el Tantō?',
      dialect: '¿En qué variante del español?',
      companion: '¿Quieres un compañero de taller (Tamagotchi)?',
    },
    hints: {
      discipline: 'Define el motor con que se procesa tu texto.',
      hardware: 'Define cuánto espacio ocupa el lienzo y dónde van los paneles.',
      experience: 'Por ahora solo queda en tu perfil; servirá para ajustar la ayuda más adelante.',
      register: 'Cambia el tono, nunca el contenido de la crítica.',
      dialect: 'Más variantes pronto.',
      companion:
        'Un pequeño acompañante que reaccionará a los hitos del estudio. Todavía no está disponible; tu respuesta queda guardada.',
    },
    disciplineHints: {
      manga: 'Curva Dramática: escenas sobre una curva de tensión.',
      webtoon: 'Curva Dramática: escenas sobre una curva de tensión.',
      comic: 'Curva Dramática: escenas sobre una curva de tensión.',
      manhua: 'Curva Dramática: escenas sobre una curva de tensión.',
      storyboard: 'Cinematográfico: tu guion desglosado plano a plano.',
    },
    hardwareHints: {
      pcOnly: 'Un monitor, mouse o tableta. Lienzo al {n} %.',
      pcWithScreenlessTablet: 'Monitor y tableta gráfica sin pantalla. Lienzo al {n} %.',
      tabletOnly: 'Tablet con lápiz, paneles como cajones. Lienzo al {n} %.',
    },
    experience: {
      beginner: 'Estoy empezando',
      someWorks: 'Tengo algunas obras',
      professional: 'Profesional',
    },
    registerExample: 'Ejemplo: «{text}»',
    dialects: {
      'es-CL': 'Español (Chile)',
    },
    companion: {
      yes: 'Sí',
      no: 'No, interfaz mínima',
    },
    profileTitle: 'Tu perfil de estudio',
    profileBody: 'Esta configuración sale de tus respuestas. Revísala y cambia lo que quieras antes de empezar.',
    profileRows: {
      discipline: 'Disciplina',
      engine: 'Motor',
      hardware: 'Modo de trabajo',
      canvas: 'Lienzo',
      experience: 'Experiencia',
      register: 'Registro del Tantō',
      dialect: 'Idioma',
      companion: 'Compañero de taller',
    },
    canvasValue: '{n} % del ancho con ambos paneles abiertos',
    engineValue: {
      cinematic: 'Cinematográfico: guion → planos con tipo, cámara y duración.',
      dramaticCurve: 'Curva Dramática: escenas con tensión y beats de estructura.',
    },
    accept: 'Aceptar y empezar',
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
