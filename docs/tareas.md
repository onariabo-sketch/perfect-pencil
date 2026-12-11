# Lista de tareas

Creada: 10-12-2026 · revisada: 11-12-2026 (comparada con los commits y el código). Ordenadas por impacto en la demo y el video. Tamaño: S = una sesión corta · M = una sesión · L = varias sesiones.
Origen: **N** = la hilaron Pepe y Omar · **C** = la propone Claude · **E** = viene de la especificación o los planes.
Estado: ✅ lista · ⏳ esperando una decisión · 🟢 se puede empezar.

## Bloque 0 — Orden de la casa
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 0.1 | Guardar en Git los documentos nuevos y el CLAUDE.md actualizado | S | C | ✅ 10-12-2026 (firma local "Pepe") |
| 0.2 | Crear `docs/ESTADO.md` real (hecho, pendiente, riesgos) a partir del informe y los planes | S | N | ✅ 10-12-2026 |
| 0.3 | Pasar a la especificación las decisiones ya tomadas que siguen como "temas abiertos" (preguntas del onboarding, vertical del demo, .psd, Tantō) | S | E | 🟢 |

## Bloque 1 — Lo que se ve en la demo
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 1.1 | **Capas en el Estudio**: crear, ocultar, bloquear, reordenar y opacidad; respaldo compatible con los archivos actuales (sin cambiar las tablas de Dexie) | L | N (decisión A) | ✅ 10-12-2026 (etapa 2C; latencia mediana 8,7 ms con 4 capas) |
| 1.2 | **"Dibujar esta escena"**: desde una escena o plano de la Bóveda, abrir el Estudio con ese contexto (plano, diálogo, tensión) y volver con una miniatura y su estado (sin empezar, boceto, entintado) | M | N (contexto fundacional) | ✅ 10-12-2026 (hoja propia por escena y plano, miniatura y estado; sin cambiar las tablas de Dexie; respaldo sigue en v3) |
| 1.3 | **Plantillas de página**: B4 y A5 (manga), tira vertical (webtoon) y 16:9 (storyboard). Hoy todo usa A4 | M | E (B) | ✅ 10-12-2026 (formato por disciplina y selector por página en blanco; A4 antiguos intactos; sin cambiar las tablas de Dexie; respaldo sigue en v3) |
| 1.4 | **Biblioteca con miniaturas y búsqueda** | S | E (B) | 🟢 (hoy la Biblioteca no tiene buscador ni miniaturas; las escenas y planos sí tienen miniatura desde la 1.2) |
| 1.5 | **Rotación del lienzo con dos dedos** | S | E (B) | 🟢 (hoy el lienzo hace zoom y desplazamiento, no rota) |
| 1.6 | **Modo Demo**: espacio de trabajo aislado con los proyectos de ejemplo, sin tocar proyectos reales | M | N (aprobado) | 🟢 **siguiente** (se puede hacer con una base de datos aparte con las mismas tablas, sin cambiar el esquema congelado) |

## Bloque 2 — Tantō y onboarding
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 2.1 | **Voz de Tantō**: revisar los mensajes actuales para que sean asertivos y con criterio propio, sin ser condescendientes | S | N | ✅ 11-12-2026 (15 mensajes en 3 registros: dato, consecuencia y acción; el registro cambia el tono, no el contenido; sin elogios ni frases personales; el panel en silencio explica por qué; reglas sin cambios) |
| 2.2 | **Onboarding reformulado** (6 preguntas de `docs/onboarding-propuesta.md`) | M | N | 🟢 propuesta aprobada 11-12-2026 (las preguntas 2, 4 y la intervención de la 5 requieren trabajo nuevo) |
| 2.3 | **Idioma y jerga por proyecto**: preferencia por defecto más campo por proyecto (solo español de Chile por ahora, sin cerrar el diseño) | S | N (A) | ✅ 10-12-2026 (selector «Idioma de este proyecto» en la Bóveda; sin cambiar las tablas de Dexie; respaldo sigue en v3) |
| 2.4 | **Tantō "real, pero pequeño"**: probar 2 o 3 modelos pequeños con licencia comercial y medir si corren en PC y en tablet | L | N (A) | 🟢 arquitectura aprobada 11-12-2026 (agregar el modelo o su librería se pide antes) |
| 2.5 | **Tamagotchi** como forma visual de Tantō (avatar con expresiones) | M | N | ⏳ se decide junto con el estilo de la 3.1 (elige Omar) |

## Bloque 3 — Pulido
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 3.1 | **Dirección de arte**: proponer 3 estilos (paleta y tipografías libres), Omar elige y se aplica con un sistema de estilos único | M | N (Maestro 1) | 🟢 la propuesta; aplicarla espera la elección |
| 3.2 | **Carga inicial más rápida**: dividir el archivo principal (hoy ~530 KB) | S | C | 🟢 |
| 3.3 | **Revisión de textos**: erratas, tono chileno, nada de "la autora" (hoy no aparece) | S | N | 🟢 |
| 3.4 | **Prueba en tablet real** (lápiz, tacto, instalación como app) | S | E | ⏳ 12-12-2026: lo hacen ustedes con una guía mía |

## Bloque 4 — Material para postular
| # | Tarea | Tamaño | Origen | Estado |
|---|---|---|---|---|
| 4.1 | **Nuevo guion del video**: explicativo, convincente, con lo exclusivo de la app | M | N | ⏳ después del bloque 1 (faltan 1.4, 1.5 y 1.6) |
| 4.2 | **One-pager ejecutivo** (problema, solución, modelo de negocio, tracción) | S | E | 🟢 |
| 4.3 | **Carpeta común de postulación** (presentación, presupuesto, equipo) | M | C | ⏳ después de 4.2 |

## Más adelante
GitHub privado · Microsoft for Startups (cuando Tantō use la nube) · cofundador técnico · Pantalla 3 · exportar a `.psd`.

## Orden recomendado
0.1 ✅ → 0.2 ✅ → 1.1 ✅ → 2.3 ✅ → 1.2 ✅ → 1.3 ✅ → 2.1 ✅ → **1.6** → 4.2 → 3.1 → 2.2 → 2.4 → el resto. La 3.4 (tablet) se hace el 12-12-2026.

## Decisiones pendientes de ustedes
1. **3.1 Estilo visual:** Omar elige uno de los 3 estilos cuando estén propuestos; ahí se decide también el Tamagotchi (2.5).
2. **3.4 Prueba en tablet:** el 12-12-2026, con una guía que preparo antes.

Aprobado el 11-12-2026: onboarding (2.2) y arquitectura de Tantō (2.4).
