# Decisiones

(A) decisión firme de Omar · (B) propuesta aceptada por Omar · (C) sin confirmar: no se construye.
"¿?" = el contexto fundacional no trae etiqueta; Omar o Pepe deben asignarla.

## Producto
| Decisión | Etiqueta |
|---|---|
| Autoría 100 % humana; la IA no dibuja ni genera arte | A (regla no negociable) |
| Sin backend, sin LLM, sin servicios de pago en esta fase | A (regla no negociable) |
| Solo tablets y PC; celulares excluidos | ¿? |
| Tres pantallas: Bóveda de Transmutación, Estudio de Escena, Mesa Editorial y Exportación | ¿? |
| Narrativa serializada (Manga, Webtoon, Manhua, Cómic) en Pantalla 1, con curva de tensión y 5 plantillas: 3 Actos, Kishōtenketsu, Camino del Héroe, del Villano, del Ermitaño | A/B (confirmado por Pepe, 10-12-2026; falta precisar cuál) |
| Flujo Storyboard (desglose por plano, densidad de diálogo, planos en silencio y de corte), separado de la narrativa serializada | A |
| No alterar las reglas del motor de tensión ni el esquema de datos hasta revisar el esquema | Instrucción de trabajo (10-12-2026) |
| Lienzo por modo de hardware (tabla en `CLAUDE.md`) | ¿? |
| Estudio de Escena: 8 capas, 100 deshacer, presión, rechazo de palma, estabilizador | ¿? |
| Lista de proyectos con miniaturas y búsqueda | B (C6 original de Omar) |
| Plantillas de página B4, A5, tira webtoon y 16:9 | B (C5 original de Omar) |
| Rotación del lienzo con dos dedos | B (C4 original de Omar) |
| Nombres exactos de los 3 pinceles de entintado | C — hasta que Omar los confirme |
| Capa Cero: se audita y se extiende (dividir, unir, mover borde, aviso de gesto no reconocido, vínculo a cuadro); prohibido reescribirla | Instrucción de trabajo (10-12-2026) |
| Maestro 3 (C4–C6) congelado hasta aprobar el esquema único de Dexie (proyectos, cuadros, estados, miniaturas, viñetas, capas). Aclarado por Pepe el 11-12-2026: lo congelado son los cambios al esquema; las partes de C4–C6 que no lo cambian se pueden hacer (C5, plantillas, ya hecha en la tarea 1.3 sin cambiar el esquema) | Instrucción de trabajo (10-12-2026) |

## Tantō
| Decisión | Etiqueta |
|---|---|
| Sobrio, directo, no complaciente; no simula afecto | ¿? |
| Tres registros: Formal, Intermedio, Informal (chileno por defecto) | ¿? |
| Silencio tras 3 descartes seguidos, señal mínima, reactivación manual | ¿? |
| Reglas deterministas tras `CopilotProvider` | A (regla no negociable) |
| Onboarding obligatorio de 6 preguntas, editable en Configuración | A — preguntas de `docs/onboarding-propuesta.md` aprobadas por Pepe (11-12-2026); tarea 2.2 |
| Banco de 144 mensajes (8 × 6 categorías × 3 registros): lo redacta Claude en el chat de arquitectura, lo revisa Pepe y Claude Code solo importa el archivo de datos | Instrucción de trabajo (10-12-2026) |
| Modo Tamagotchi solo si el usuario lo activa | ¿? |

## Datos, derechos y exportación
| Decisión | Etiqueta |
|---|---|
| Todo privado por defecto | ¿? |
| Aporte voluntario a una base común (por proyecto, capa, trazo u otro) | C — requiere revisión legal; no se construye |
| Diseño de niveles de aporte a la base común | C |
| Prometer exportación `.psd` | C |
| Exportación `.clip` (formato cerrado), solo como investigación | C |

## Respaldo, demo y medición (Maestro 4, 10-12-2026)
| Decisión | Etiqueta |
|---|---|
| Respaldo `.perfectpencil` (ZIP con JSON e imágenes): usar la librería ZIP que ya tenga el repo; si no hay, se autoriza `fflate` (MIT). Prohibido escribir ZIP a mano | Aprobado por Pepe |
| Lighthouse se mide a mano en Chrome DevTools (incógnito); no se agrega como dependencia | Aprobado por Pepe |
| Modo Demo usa un espacio de trabajo aislado en Dexie; nunca borra ni sobrescribe proyectos reales | Aprobado por Pepe |
| Modo Demo y tests de Tantō se desacoplan si faltan las 6 preguntas o el banco de mensajes | Aprobado por Pepe |

## Decisiones con Omar y Pepe (10-12-2026)
| Decisión | Etiqueta |
|---|---|
| El proyecto no existe en GitHub. Se creará un repositorio privado más adelante; antes, dejar documentación y estructura ordenadas | A |
| Banco de 144 mensajes de Tantō (`docs/borradores/tanto-banco-archivado.md`): se archiva para más adelante; la demo usa los mensajes que ya existen en el código | A |
| Tantō: asistente con rol y criterio propios; orienta con asertividad, tiene implicancias y no es condescendiente | A |
| Respaldo: se mantiene el formato `.json` actual; no se rehace como `.perfectpencil` ni se agrega `fflate` | A |
| Capas en la Pantalla 2: deben funcionar en la demo de la app; el video no necesita mostrarlas todas | A |
| Video: no existe; solo el guion `DEMO_60S.md`. Se reescribe para que sea explicativo, convenza y muestre lo exclusivo de la app | A |
| Sin servidor durante la demo | A |
| Marca "Perfect Pencil": riesgo aceptado (rubro distinto al de Faber-Castell); plan B: cambiar el nombre | A |

## Aprobaciones de Pepe (11-12-2026)
| Decisión | Etiqueta |
|---|---|
| Onboarding reformulado según `docs/onboarding-propuesta.md` (6 preguntas; idioma y Tamagotchi pasan a Configuración). Mover el Tamagotchi fuera del cuestionario cambia la especificación: avisar a Omar | Aprobado por Pepe |
| Arquitectura de Tantō en 4 capas según `docs/tanto-ia-pequena.md` (video: capas 1, 2 y 4; demo: capa 3 con IA pequeña en PC). Agregar un modelo o librería sigue pidiendo permiso | Aprobado por Pepe |
| La dirección de arte del Tamagotchi (2.5) se decide junto con el estilo visual (3.1) | Aprobado por Pepe |
| Prueba en tablet real (3.4): se hace el 12-12-2026 | Instrucción de trabajo |

| Exportar a `.psd` con capas: promesa firme del producto (se presenta así en las postulaciones; no se programa para la demo) | A |
| Tantō "real, pero pequeño": IA pequeña local dedicada a la app, combinada con reglas y textos preprogramados; emula solo lo necesario para la demo y el video. **Cambia la regla anterior de "cero LLM"** | A (diseño técnico por aprobar) |
| La demo también debe servir para recoger opiniones de autores (algunos fondos piden testimonios o encuestas de ~15 artistas) | A |

| Tamagotchi: no es un módulo aparte, es una forma de Tantō más cercana y centrada en el usuario (como un asistente animado en pantalla), siempre integrado con Tantō | A |
| Idioma y jerga: varios idiomas y variantes regionales. Hay una preferencia por defecto y otra por proyecto (cada proyecto puede usar otra jerga). Aplica a la interfaz, a Tantō, a la voz y a los textos de la obra. Es totalmente manual y editable | A |
| Prioridad actual: que Claude entienda el software completo antes de definir el video; las entrevistas quedan en pausa; el foco pasa a los fondos e incubadoras disponibles | Instrucción de trabajo |

| Financiamiento: foco en fondos bien definidos (Corfo Semilla Inicia primero; Sercotec Capital Semilla y Start-Up Chile Build después). Ruta en `docs/ruta-postulacion.md` | A |
| Falta un cofundador técnico: es prioridad buscarlo | A |
| Microsoft for Startups: postular cuando Tantō necesite la nube | A |
| Fuera de foco: requisito de "15 artistas", aceleradoras extranjeras con sede física | A |
| Datos contradictorios: se anotan en `docs/verificar-a-mano.md` y no se usan hasta confirmarlos | Instrucción de trabajo |

Reemplaza lo dicho más arriba sobre el respaldo `.perfectpencil`, `fflate` y el banco de mensajes.

## Negocio
| Decisión | Etiqueta |
|---|---|
| Cero usuarios de pago hasta postular a Semilla Inicia | A (regla no negociable) |
| Presupuesto $0 en infraestructura y APIs hasta el 25-12-2026 | A (regla no negociable) |
