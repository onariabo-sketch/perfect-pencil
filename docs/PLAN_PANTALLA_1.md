# Plan de construcción — Pantalla 1: Bóveda de Transmutación

Meta del primer mes: un prototipo navegable de la Pantalla 1 que sirva para grabar el
video demo de 60 segundos. Cada tarea es una sesión corta de Claude Code.

## Tarea 0 — Esqueleto del proyecto
- Crear proyecto Vite + React + TS, configurar PWA (manifest con nombre "Perfect Pencil").
- Estructura: `src/features/vault/`, `src/features/onboarding/`, `src/core/`,
  `src/i18n/`, `src/storage/`.
- Aviso de "solo tablet o PC" bajo 768 px de ancho.
- Listo cuando: `npm run dev` abre una página vacía con la barra superior y la app se
  puede instalar como PWA.

## Tarea 1 — Diseño adaptable por hardware (versión simple)
- Selector manual de modo: PC solo (lienzo 50–55 %), PC + tableta sin pantalla (75 %),
  Tablet sola (92–95 %). El modo doble pantalla queda para después.
- Paneles laterales colapsables.
- Listo cuando: al cambiar de modo, el área central cambia a los porcentajes correctos.

## Tarea 2 — Proyectos guardados localmente
- Crear, abrir, renombrar y borrar proyectos. Cada proyecto tiene disciplina:
  Manga, Webtoon, Cómic, Manhua o Storyboard.
- Guardado automático en IndexedDB; funciona sin internet.
- Listo cuando: recargo la página y mis proyectos siguen ahí.

## Tarea 3 — Ingesta de texto
- Área para pegar guion o notas desordenadas, o importar un `.txt`.
- La disciplina del proyecto decide qué motor se usa (Tarea 4 o Tarea 5).

## Tarea 4 — Motor Cinematográfico (Storyboard) ★ prioridad
- Parser determinista de guion: detecta escenas (INT./EXT.), personajes en mayúsculas,
  diálogos y acciones.
- Convierte cada bloque en tarjetas de plano con tipo sugerido (General, Medio, Primer
  plano, Primerísimo primer plano, Sobre el hombro) que el usuario puede cambiar.
- Control de diálogo: dividir un diálogo en varios planos o juntar varios en uno.
- Nodos nativos: [PLANO EN SILENCIO] y [PLANO CORTE / INSERTO].
- Metadatos de cámara (Paneo, Tilt, Dolly, Zoom, Fijo) y duración estimada en segundos.
- Tarjetas reordenables arrastrando.
- Pruebas unitarias del parser con 3 guiones de ejemplo.

## Tarea 5 — Motor de Curva Dramática (Manga / Webtoon / Cómic)
- Tarjetas de escena con un valor de tensión (0–10) editable.
- Gráfico de curva de tensión sobre las tarjetas.
- Plantillas: 3 actos, Kishōtenketsu, Viaje del Héroe, Camino del Villano, Camino del
  Ermitaño. Cada plantilla marca dónde debería ir cada beat.

## Tarea 6 — Tantō básico (sin LLM)
- Panel lateral del copiloto con reglas deterministas, por ejemplo:
  - tensión plana en 3+ escenas seguidas;
  - beat obligatorio de la plantilla que falta;
  - escena de storyboard con exceso de diálogo para su duración;
  - personaje secundario que desaparece por muchas escenas.
- Tono sobrio, sin elogios vacíos. Textos en el archivo de traducciones con 3 registros.
- Stealth Mode simple: si el usuario descarta 3 sugerencias seguidas, el Tantō se calla
  hasta que lo llamen con un botón.

## Tarea 7 — Tutorial obligatorio (versión corta)
- Primera vez que abre la app: cuestionario de 5–6 preguntas (disciplina, hardware,
  experiencia, registro del Tantō, dialecto, Tamagotchi sí/no).
- Genera un perfil de configuración que el usuario revisa y acepta.
- Todo editable después en Configuración.

## Tarea 8 — Pulido para el demo
- Proyecto de ejemplo precargado (guion corto original, sin material ajeno).
- Revisar fluidez en tablet y PC. Grabar el demo.

## Tarea 9 — Respaldo de proyectos
- Biblioteca: «Exportar» por proyecto, «Exportar todo» e «Importar proyecto».
- Archivo `.json` con `format`, `formatVersion`, fecha de exportación y los datos
  completos de cada proyecto (guion, planos, escenas, curva, estado del Tantō). Nombre
  del archivo solo con a-z, 0-9 y guiones.
- Importar valida todo el archivo antes de guardar; si es inválido o de una versión
  desconocida muestra un mensaje claro y no toca nada. Si el proyecto ya existe pregunta
  si crear una copia, reemplazar u omitir; nunca sobrescribe sin confirmar. Cada
  proyecto se guarda en una sola transacción.
- Pide `navigator.storage.persist()` una vez tras el tutorial; Configuración muestra si
  el navegador lo concedió y avisa cuando no.
- Recordatorio discreto si pasan más de 7 días sin exportar (cuenta desde la última
  exportación o el primer arranque; «Más tarde» lo pospone 7 días).
- Sin dependencias nuevas ni servicios externos.

## Tarea 10 — Desglose confiable del guion
- Pegar texto o importar un `.txt` (UTF-8, Windows-1252 o UTF-16 de Word) dispara el
  mismo desglose automático. Si ya hay planos o escenas, pregunta antes de
  reemplazarlos; «Regenerar» siempre pide confirmación y se puede deshacer.
- Parser: un párrafo por línea, `NOMBRE (acotación) diálogo` en una línea, nombre
  seguido del diálogo cuando ese personaje ya habló, diálogos que empiezan con «...»,
  tipos de plano escritos («PRIMERÍSIMO PLANO:»), listas, flash cuts, transiciones con
  adverbio o nota («LENTO FUNDIDO A NEGRO. (…)») y separadores («____»).
- Lo que viene después de la transición final se deja fuera y se avisa. El usuario
  puede marcar cualquier bloque con «Marcar como nota» (`[NOTA]` … `[/NOTA]`): nunca
  se convierte en planos ni escenas.
- Si no hay estructura de guion: mensaje con el formato esperado y «Dividir por
  párrafos».
- Storyboard: grilla de cuadros numerados con tipo de plano, cámara y duración arriba,
  y el diálogo o la acción debajo. Se mantiene reordenar, dividir, juntar y borrar.
- Manga, Webtoon, Cómic y Manhua: línea que explica el motor («Este proyecto es Manga:
  se divide en escenas…») y «Convertir a Storyboard» con confirmación, sin perder el
  texto; se puede volver al tipo anterior.
- Proyecto de ejemplo «Escena de prueba» (escena del fundador con los nombres
  reemplazados por roles).
- Legibilidad a 1280 y 1920 px: texto mínimo de 13 px, gris secundario más claro,
  encabezados del árbol sin cortar.

## Fuera de este mes
Pantalla 2, Pantalla 3, doble pantalla sincronizada, Supabase, LLM real, colaboración.
