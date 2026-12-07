# Perfect Pencil — Informe de avance (Pantalla 1)

**Fecha:** 2026-12-06
**Alcance:** Pantalla 1, Bóveda de Transmutación, según `docs/PLAN_PANTALLA_1.md`.
**Estado:** las 9 tareas del plan (0 a 8) están terminadas.
- 15 commits.
- 106 tests automáticos, todos pasan; el build de producción también.
- Unas 4.400 líneas de código, sin contar los tests.
- **Lo único pendiente del plan es grabar el video demo.** El guion de grabación ya está listo.

---

## 1. Qué es y bajo qué reglas se construyó

Perfect Pencil es una PWA para mangakas y artistas de webtoon, cómic, manhua y storyboard. La IA nunca dibuja: ordena ideas, desglosa guiones y audita la estructura de la historia.

Reglas que se respetaron en todo el desarrollo:
- **Equipos:** solo tablet y PC, desde 768 px de ancho. En pantallas más chicas se muestra un aviso.
- **Costo y servicios:** sin backend, sin Supabase, sin LLM y sin servicios de pago. Todo es local (IndexedDB) y funciona sin internet.
- **Asistencia:** todo lo que propone la app se puede editar y deshacer.
- **Tantō:** nunca adula ni simula afecto, y tiene Modo Sigilo.
- **Idioma:** la interfaz está en español de Chile, con todos los textos en un solo archivo de traducciones. El código y los commits están en inglés.
- **Alcance:** no se construyó nada marcado `optional_unconfirmed` en la especificación.
- **Aislamiento:** la app no menciona el libro del fundador en ningún lugar.

**Stack:**
- Vite, React 19 y TypeScript en modo estricto.
- vite-plugin-pwa para la PWA y Dexie sobre IndexedDB para guardar.
- CSS Modules para estilos y Vitest para tests.
- @dnd-kit para arrastrar y soltar.

---

## 2. Lo realizado, tarea por tarea

| Tarea | Resultado |
|---|---|
| **0. Esqueleto** | Proyecto base con PWA instalable (manifiesto e íconos), barra superior y aviso para pantallas de menos de 768 px. |
| **1. Diseño adaptable** | Tres modos de trabajo: PC solo (lienzo 55 %), PC + tableta sin pantalla (75 %) y Tablet sola (94 %). Los paneles laterales se pueden colapsar y el lienzo crece al hacerlo. En modo tablet los paneles se abren como cajones encima del lienzo. |
| **2. Proyectos locales** | Crear, abrir, renombrar y borrar proyectos, cada uno con su disciplina (Manga, Webtoon, Cómic, Manhua o Storyboard). Guardado automático en IndexedDB. |
| **3. Ingesta de texto** | Pegar o escribir un guion o notas, o importar un `.txt` de hasta 1 MB (acepta UTF-8 y Windows-1252). Se guarda solo y la disciplina decide qué motor se usa. |
| **4. Motor Cinematográfico** (Storyboard) | Ver detalle abajo. |
| **5. Motor de Curva Dramática** (Manga, Webtoon, Cómic, Manhua) | Ver detalle abajo. |
| **6. Tantō básico, sin LLM** | Ver detalle abajo. |
| **7. Tutorial obligatorio y Configuración** | Ver detalle abajo. |
| **8. Pulido para el demo** | Ver detalle abajo. |

**Tarea 4 – Motor Cinematográfico**
- **Parser determinista de guion:** detecta escenas (INT./EXT.), personajes, diálogos, acotaciones y acciones. Tolera notas desordenadas, encabezados en minúscula, falta de líneas en blanco y diálogos en una línea («NOMBRE: texto»).
- **Planos:**
  - cada plano trae un tipo sugerido, cámara y duración estimada;
  - la duración se calcula así: diálogo a 2,5 palabras por segundo (mínimo 1,5 s) y acción con 2 s base más 0,2 s por palabra (máximo 8 s);
  - incluye los nodos nativos [PLANO EN SILENCIO] y [INSERTO].
- **Edición:** dividir, juntar, borrar, reordenar arrastrando, deshacer (hasta 50 pasos) y regenerar con confirmación.
- **Navegación:** un árbol de escenas en el panel izquierdo.

**Tarea 5 – Motor de Curva Dramática**
- **Escenas:** salen de los encabezados del guion o, si son notas, de cada párrafo.
- **Tarjetas:** cada escena muestra título, resumen, tensión de 0 a 10 y beat. El gráfico de la curva de tensión va sobre las tarjetas, alineado con ellas.
- **Plantillas:** cinco, y cada una marca en qué escena debería ir cada beat.
  - 3 actos.
  - Kishōtenketsu.
  - Viaje del Héroe, con 12 etapas.
  - Camino del Villano, con beats que propuse y aprobaste.
  - Camino del Ermitaño, también con beats que propuse y aprobaste.
- **Edición:** reordenar, agregar, borrar y deshacer. Al cambiar de plantilla se conservan los beats que siguen siendo válidos.

**Tarea 6 – Tantō básico**
- **Diseño:** la lógica vive detrás de una interfaz `CopilotProvider`, para conectar un LLM más adelante sin rehacer nada.
- **Cuatro reglas:**
  - tensión plana: 3 o más escenas seguidas dentro de 1 punto;
  - beats que faltan: una sola observación agrupada que apunta a la escena donde debería ir el primero;
  - diálogo que no cabe en el plano, con 10 % de tolerancia;
  - personaje secundario ausente 4 o más escenas, o que desaparece y no vuelve. No cuenta al protagonista ni a quien aparece una sola vez.
- **Mensajes:** en tres registros (formal, intermedio e informal chileno), sin elogios, con «Ir a la escena» o «Ir al plano» y «Descartar».
- **Modo Sigilo:** con 3 descartes seguidos el Tantō se calla hasta que pulsas «Llamar al Tantō». Ese estado se guarda por proyecto.
- **Indicador:** un contador discreto en la barra superior cuando el panel está cerrado o en modo tablet.

**Tarea 7 – Tutorial obligatorio y Configuración**
- **Flujo:** bienvenida, 6 preguntas y revisión del perfil. No se puede saltar.
- **Las 6 preguntas:** disciplina, equipo, experiencia, registro del Tantō (con un mensaje de ejemplo), dialecto y compañero Tamagotchi.
- **Perfil:** se arma con reglas, sin LLM, y se puede editar antes de aceptarlo. Define el modo de trabajo y el registro del Tantō, y deja preseleccionada la disciplina para los proyectos nuevos.
- **Configuración (⚙):** permite editar cada valor y repetir el cuestionario.

**Tarea 8 – Pulido para el demo**
- **Dos proyectos de ejemplo originales**, que se crean al primer arranque o con un botón en la Biblioteca:
  - «La última salida» (Storyboard): 3 escenas y 14 planos.
  - «La isla sin faro» (Manga): 8 escenas, preparada para que el Tantō detecte un tramo plano y un beat faltante.
- **Revisión de fluidez:** sin desbordes a 768, 1024, 1280 y 1920 px. Con 100 escenas o 300 planos, cada edición toma de 7 a 16 ms en producción.
- **Guion del video:** `docs/DEMO_60S.md`, híbrido con Storyboard primero. Hay un test que verifica que los pasos del guion siguen funcionando.

---

## 3. Decisiones que tomó el fundador durante el mes

1. Al colapsar un panel lateral, el lienzo crece.
2. Se aprobaron los beats del Camino del Villano y del Camino del Ermitaño, y los umbrales y el tono de los mensajes del Tantō.
3. **Cuestionario** (la especificación lo tenía como tema abierto):
   - se aprobaron las 6 preguntas;
   - el dialecto queda solo como «Español (Chile)» por ahora;
   - el Tamagotchi y la experiencia se guardan pero todavía no tienen efecto;
   - no se pregunta por obras previas para Author DNA.
4. **Vertical del demo** (también era tema abierto): híbrido, con Storyboard primero.

**Sugerencia:** pasar las decisiones 3 y 4 a `especificacion_maestra_unificada.json`, que todavía las lista en `open_items`.

---

## 4. Limitaciones conocidas y riesgos

- **Sin respaldo ni exportación de proyectos.** Todo vive en el navegador, así que si el usuario borra los datos del sitio, pierde su trabajo. Es el riesgo más importante antes de ponerlo en manos de usuarios.
- **No se ha probado en una tablet física.** Solo se probó con tamaños de pantalla emulados. Falta probar tacto, lápiz y la instalación como PWA en el dispositivo.
- **El historial de «Deshacer» vive en memoria:** se pierde al recargar la página.
- **El Modo Sigilo solo reacciona a descartes.** No detecta fatiga ni flujo profundo, como pide la especificación completa.
- **El Tantō solo reconoce a los personajes que hablan.** Si alguien aparece solo en acciones, no lo cuenta.
- **Dialecto, Tamagotchi y experiencia** se guardan en el perfil pero no cambian nada todavía.
- **No existe el modo doble pantalla** (PC + tableta con pantalla), por decisión de alcance.
- **El parser es heurístico.** Funciona bien con formato de guion estándar y notas sueltas, pero formatos muy raros pueden dar escenas mal cortadas. Todo se puede editar y regenerar.

---

## 5. Pendiente inmediato (Fase 0, según la especificación)

- **Grabar el video demo de 60 s** con `docs/DEMO_60S.md`. Hay que grabarlo con la versión de producción: `npm run build` y luego `npm run preview`.
- **Executive One-Pager:** la especificación lo marca como pendiente.
- **Temas abiertos que siguen sin resolver:**
  - revisar dominio y marca de «Perfect Pencil» (Faber-Castell vende un producto con ese nombre; consultar INAPI);
  - precios del SaaS;
  - mínimo de obras para el nivel Author DNA;
  - cómo dividir el trabajo con el colaborador.

---

## 6. Próximos pasos posibles (para decidir)

1. **Robustez antes de usuarios reales:**
   - exportar e importar proyectos (archivo JSON y/o el texto del guion);
   - pedir almacenamiento persistente (`navigator.storage.persist`);
   - prueba en tablet física.
2. **Pantalla 2, Estudio de Escena:** solo cuando el fundador lo pida, según `CLAUDE.md`.
3. **Pantalla 3, Mesa Editorial:** solo cuando el fundador lo pida.
4. **Profundizar el Tantō:**
   - más reglas, por ejemplo ritmo de planos o escenas sin conflicto;
   - nivel de intervención configurable;
   - Modo Sigilo por fatiga o flujo.
5. **Activar lo que ya está en el perfil:**
   - más dialectos, de los que la especificación nombra mexicano, rioplatense, peninsular, neutro, inglés y japonés;
   - el widget Tamagotchi, junto con las bromas del registro informal;
   - usar la experiencia para ajustar la ayuda.
6. **Modo doble pantalla sincronizada:** está fuera de este mes según el plan.
7. **LLM real detrás de `CopilotProvider`:** requiere aprobar costos, y la especificación lo deja para después.

**Preguntas para refinar el siguiente mes:**
- ¿Qué va primero: robustez (respaldo y tablet real) o avanzar a la Pantalla 2?
- ¿Se prueba con usuarios reales después del demo? Si es así, el respaldo pasa a ser obligatorio.
- ¿Qué dialecto sigue después del chileno?
- ¿Habrá un plan escrito para la Pantalla 2, como `PLAN_PANTALLA_1.md`, o lo armamos desde la especificación?
