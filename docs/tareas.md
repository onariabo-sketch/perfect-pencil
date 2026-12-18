# Lista de tareas

Creada: 10-12-2026 · revisada: 11-12-2026 (comparada con los commits y el código). Ordenadas por impacto en la demo y el video. Tamaño: S = una sesión corta · M = una sesión · L = varias sesiones.
Origen: **N** = la hilaron Pepe y Omar · **C** = la propone Claude · **E** = viene de la especificación o los planes.
Estado: ✅ lista · ⏳ esperando una decisión · 🟢 se puede empezar.

## Bloque 0 — Orden de la casa
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 0.1 | Guardar en Git los documentos nuevos y el CLAUDE.md actualizado | S | C | ✅ 10-12-2026 (firma local "Pepe") |
| 0.2 | Crear `docs/ESTADO.md` real (hecho, pendiente, riesgos) a partir del informe y los planes | S | N | ✅ 10-12-2026 |
| 0.3 | Pasar a la especificación las decisiones ya tomadas que siguen como "temas abiertos" (preguntas del onboarding, vertical del demo, .psd, Tantō) y lo de la revisión del 11-12-2026 (IA pequeña local, 200 pasos de deshacer, estabilizador en C, Tamagotchi en Configuración, Modo Sigilo por cansancio en C). Corregir también la regla 3 de `CLAUDE.md` ("se calla si detecta fatiga": hoy solo reacciona a 3 descartes) | S | E | 🟢 |
| 0.4 | **Preguntas para Omar**: avisarle que el Tamagotchi sale del cuestionario y pasa a Configuración; preguntarle si ya tiene un repositorio en GitHub; pedirle los nombres de los 3 pinceles de entintado | S | N | 🟢 la hacen ustedes |

## Bloque 1 — Lo que se ve en la demo
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 1.1 | **Capas en el Estudio**: crear, ocultar, bloquear, reordenar y opacidad; respaldo compatible con los archivos actuales (sin cambiar las tablas de Dexie) | L | N (decisión A) | ✅ 10-12-2026 (etapa 2C; latencia mediana 8,7 ms con 4 capas) |
| 1.2 | **"Dibujar esta escena"**: desde una escena o plano de la Bóveda, abrir el Estudio con ese contexto (plano, diálogo, tensión) y volver con una miniatura y su estado (sin empezar, boceto, entintado) | M | N (contexto fundacional) | ✅ 10-12-2026 (hoja propia por escena y plano, miniatura y estado; sin cambiar las tablas de Dexie; respaldo sigue en v3) |
| 1.3 | **Plantillas de página**: B4 y A5 (manga), tira vertical (webtoon) y 16:9 (storyboard). Hoy todo usa A4 | M | E (B) | ✅ 10-12-2026 (formato por disciplina y selector por página en blanco; A4 antiguos intactos; sin cambiar las tablas de Dexie; respaldo sigue en v3) |
| 1.4 | **Biblioteca con miniaturas y búsqueda** | S | E (B) | 🟢 (hoy la Biblioteca no tiene buscador ni miniaturas; las escenas y planos sí tienen miniatura desde la 1.2) |
| 1.5 | **Rotación del lienzo con dos dedos** | S | E (B) | 🟢 (hoy el lienzo hace zoom y desplazamiento, no rota) |
| 1.7 | **Herramientas de dibujo profesionales**: 5 tipos de pincel, estabilizador y modos de fusión por capa (pedido por Omar el 16-12-2026) | M | N | 🟡 en `main` desde el 17-12-2026 (hecha el 16-12-2026): build y pruebas pasan; falta probarlo a mano y que Omar lo apruebe. Siguen: formas y reglas, relleno, selección y transformación (ver el documento «Editor de dibujo profesional») |
| 1.8 | **Herramientas de dibujo, segunda parte**: formas (línea, rectángulo, elipse), simetría, seleccionar y transformar sin pérdida, deformar, cuentagotas, color por capa y capas de recorte (pedido por Omar el 16-12-2026) | M | N | 🟡 en `main` desde el 17-12-2026 (hecha el 16-12-2026): build y pruebas pasan; falta probarlo a mano y que Omar lo apruebe. Siguen: balde de relleno, reglas de perspectiva, texto y globos, exportar PNG y PSD |
| 1.9 | **Asistente de perspectiva**: el usuario traza líneas guía en la capa «Perspectiva» (al fondo), un botón detecta si es perspectiva de 1, 2 o 3 puntos y dibuja la cuadrícula; la herramienta Línea la sigue (pedido por Omar el 16-12-2026) | M | N | 🟡 en `main` desde el 17-12-2026 (hecha el 16-12-2026): build y pruebas pasan; falta probarlo a mano y que Omar lo apruebe. Siguen: mover los puntos de fuga a mano y que el pincel libre también siga la perspectiva. 18-12-2026: detección con líneas simples y un punto de fuga por viñeta, en el PR «editor-feedback-1» (sin unir) |
| 1.10 | **Selector de color**: muestras numeradas, rueda cromática y espectro abierto, con brillo, opacidad (guardada en cada trazo), código y recientes (pedido por Omar el 17-12-2026) | M | N | 🟡 en `main` desde el 17-12-2026 (hecha el 17-12-2026): build y pruebas pasan; falta probarlo a mano y que Omar lo apruebe |
| 1.12 | **Muñecos 3D de referencia**: capa «Muñecos» con una biblioteca de 7 cuerpos; cada muñeco cambia de altura, peso, tipo de cuerpo (somatotipo: ectomorfo, mesomorfo, endomorfo), complexión ósea y silueta; se posa arrastrando sus puntos y se mueve, gira y agranda con el dedo o el lápiz (pedido por Omar el 17-12-2026) | M | N | 🟡 en `main` desde el 17-12-2026 (hecha el 17-12-2026): build y pruebas pasan; falta probarlo a mano en tablet y que Omar lo apruebe |
| 1.13 | **Boceto a muñeco** (herramienta propia de la app): hasta 10 muñecos favoritos, cada uno con su color; en la capa «Boceto de personajes» se elige el color del favorito y se boceta el personaje con trazos simples; el botón «Ajustar muñecos al boceto» pone cada muñeco sobre su boceto, con su pose, giro y tamaño, y la inclinación según el horizonte. Se desbloquea después de detectar la perspectiva (pedido por Omar el 17-12-2026) | M | N | 🟡 en `main` desde el 17-12-2026 (hecha el 17-12-2026): build y pruebas pasan; mejorado el mismo día (contornos, sombreado, escorzo, goma, personajes cercanos, velocidad, gesto de dos dedos y «Frente ↔ espalda»); falta probarlo a mano en tablet con bocetos reales y que Omar lo apruebe |
| 1.14 | **Diálogos y texto**: capa «Diálogos» con globos de diálogo, pensamiento, grito, susurro, narración y texto suelto; colita que apunta a quien habla; el globo crece con el texto (pedido por Omar el 18-12-2026, que no los encontraba) | M | N | 🟡 PR «editor-feedback-1» abierto el 18-12-2026, sin unir: build y pruebas pasan; falta probarlo a mano |
| 1.15 | **Grabador del lienzo**: en tiempo real o acelerado (timelapse de 15 s, 30 s o 1 min), solo la página, en MP4 para el iPad; se guarda en Fotos o Archivos (pedido por Omar el 18-12-2026) | M | N | 🟡 PR «canvas-recorder» abierto el 18-12-2026, sin unir: build y pruebas pasan; falta probarlo a mano en Safari del iPad |
| 1.11 | **Reglas de dibujo**: regla recta (horizontal, diagonal, vertical o en cualquier ángulo), de círculo y de óvalo; el trazo que empieza cerca la sigue; se mueve, gira y agranda con el dedo o el lápiz (pedido por Omar el 17-12-2026) | M | N | 🟡 en `main` desde el 17-12-2026 (hecha el 17-12-2026): build y pruebas pasan; falta probarlo a mano en tablet y que Omar lo apruebe |
| 1.6 | **Modo Demo**: espacio de trabajo aislado con los proyectos de ejemplo, sin tocar proyectos reales | M | N (aprobado) | ✅ 11-12-2026 (botón «Probar Modo Demo» en la Biblioteca; franja amarilla con «Reiniciar demo» y «Salir»; usa una base de datos aparte con las mismas tablas, sin cambiar el esquema; sin recordatorio de respaldo dentro de la demo; 7 pruebas confirman que no toca los proyectos reales) |

## Bloque 2 — Tantō y onboarding
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 2.1 | **Voz de Tantō**: revisar los mensajes actuales para que sean asertivos y con criterio propio, sin ser condescendientes | S | N | ✅ 11-12-2026 (15 mensajes en 3 registros: dato, consecuencia y acción; el registro cambia el tono, no el contenido; sin elogios ni frases personales; el panel en silencio explica por qué; reglas sin cambios) |
| 2.2 | **Onboarding reformulado** (6 preguntas de `docs/onboarding-propuesta.md`) | M | N | 🟢 propuesta aprobada 11-12-2026 (las preguntas 2, 4 y la intervención de la 5 requieren trabajo nuevo) |
| 2.3 | **Idioma y jerga por proyecto**: preferencia por defecto más campo por proyecto (solo español de Chile por ahora, sin cerrar el diseño) | S | N (A) | ✅ 10-12-2026 (selector «Idioma de este proyecto» en la Bóveda; sin cambiar las tablas de Dexie; respaldo sigue en v3) |
| 2.4 | **Tantō "real, pero pequeño"**: probar 2 o 3 modelos pequeños con licencia comercial y medir si corren en PC y en tablet | L | N (A) | 🟢 arquitectura aprobada 11-12-2026 (agregar el modelo o su librería se pide antes) |
| 2.5 | **Tamagotchi** como forma visual de Tantō (avatar con expresiones) | M | N | 🟡 en `main` desde el 17-12-2026: plumilla plateada con 5 estados y bromas solo en registro informal (`docs/identidad-visual.md`); falta la prueba a mano de Omar |
| 2.6 | **Respuestas preparadas de Tantō para el video** (capa 4 de `docs/tanto-ia-pequena.md`): guiones fijos ligados a los proyectos de ejemplo | M | C | No se necesita para el video (el guion aprobado usa solo los avisos que ya existen); queda para después |

## Bloque 3 — Pulido
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 3.1 | **Dirección de arte**: proponer 3 estilos (paleta y tipografías libres), Omar elige y se aplica con un sistema de estilos único | M | N (Maestro 1) | 🟡 en `main` desde el 17-12-2026: Omar eligió jade, dorado anaranjado y prisma de recompensas, con ícono nuevo, versión Noche y herramientas con símbolos y etiquetas (`docs/identidad-visual.md`); falta su prueba a mano. 18-12-2026: ícono nuevo según el boceto a mano de Omar (lapicero entero, firma urbana de pulso, «FIN» y flecha, horizonte con ventana y tintero), Día y Noche, en `main` desde el 18-12-2026 (PR 10) |
| 3.2 | **Carga inicial más rápida**: dividir el archivo principal (hoy ~530 KB) | S | C | 🟢 |
| 3.3 | **Revisión de textos**: erratas, tono chileno, nada de "la autora" (hoy no aparece) | S | N | 🟢 |
| 3.4 | **Prueba en tablet real** (lápiz, tacto, instalación como app) | S | E | ⏳ 12-12-2026: lo hacen ustedes con una guía mía |
| 3.5 | **Forma de trabajar de Claude en la app**: Tantō dice qué revisa y qué no hace, muestra cuándo está revisando, y los avisos de generación ofrecen «Deshacer» (pedido por Omar el 18-12-2026; revisión punto por punto en `docs/revision-ux.md`) | S | N | 🟡 en `main` desde el 18-12-2026 (PR 11); falta probarlo a mano y quedan 5 propuestas para decidir |

## Bloque 4 — Material para postular
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 4.1a | **Nuevo guion del video**: explicativo, convincente, con lo exclusivo de la app; no necesita mostrar todas las capas | M | N | ✅ 11-12-2026 (`docs/GUION_VIDEO.md`, 90 s, Storyboard primero; reemplaza a `DEMO_60S.md`) |
| 4.1b | **Grabación del video** con el guion aprobado | M | N | ⏳ después de 3.1 (estilo visual; el Modo Demo 1.6 ya está). Pasos de lógica del guion protegidos por `src/core/videoScript.test.ts`; la página de manga del ejemplo abre en B4 |
| 4.2 | **One-pager ejecutivo** (problema, solución, modelo de negocio, tracción) | S | E | ✅ 11-12-2026 (`docs/one-pager.md`; precios, mercado, monto y equipo quedan marcados [POR CONFIRMAR]) |
| 4.3 | **Carpeta común de postulación** (presentación, presupuesto, equipo) | M | C | ⏳ después de 4.2 |

## Más adelante
GitHub privado · Microsoft for Startups (cuando Tantō use la nube) · cofundador técnico · Pantalla 3 · exportar a `.psd` · modo doble pantalla (PC + tableta con pantalla) · Modo Sigilo por cansancio o concentración.

## Orden recomendado
Revisado el 11-12-2026 con las decisiones de esa fecha: primero lo que se ve en el video y en la postulación.
0.1 ✅ → 0.2 ✅ → 1.1 ✅ → 2.3 ✅ → 1.2 ✅ → 1.3 ✅ → 2.1 ✅ → 1.6 ✅ → 4.1a ✅ → 3.1 🟡 (en `main`; ícono del 18-12-2026 en un PR aparte; falta prueba a mano) → 4.2 ✅ → 2.2 → **4.1b grabación** → 2.4 → 1.4 → 1.5 → 0.3 → 3.2 → 3.3. La 3.4 (tablet) se hace el 12-12-2026; la 0.4 la hacen ustedes cuando hablen con Omar.

## Decisiones pendientes de ustedes
1. **0.4 Preguntas para Omar:** Tamagotchi en Configuración, repositorio en GitHub y nombres de los pinceles de entintado.
2. **3.1 Estilo visual:** Omar eligió su propia dirección (jade, dorado y prisma) el 17-12-2026; está en `main` y en `docs/identidad-visual.md`, junto con el Tamagotchi (2.5) en este estilo. Falta probarlos a mano. El ícono del 18-12-2026 (según el boceto a mano de Omar, Día y Noche) está en `main` desde el 18-12-2026; falta probarlo instalado.
3. **3.4 Prueba en tablet:** el 12-12-2026, con una guía que preparo antes.

Aprobado el 11-12-2026: onboarding (2.2) y arquitectura de Tantō (2.4).
