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
