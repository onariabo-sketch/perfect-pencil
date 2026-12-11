# Onboarding — propuesta de reformulación (aprobada por Pepe el 11-12-2026)

Fecha: 10-12-2026. Base: las 6 preguntas que hoy están en el código (`src/core/onboarding/profile.ts`).

## Diagnóstico de las preguntas actuales
| # | Pregunta actual | Problema |
|---|---|---|
| 1 | ¿En qué disciplina trabajas? | Bien. Solo admite una disciplina. |
| 2 | ¿Con qué equipo trabajas? | Falta "PC + tableta con pantalla" (está en la especificación como decidido). |
| 3 | ¿Cuánta experiencia tienes? | Se guarda pero no cambia nada en la app. |
| 4 | ¿Cómo quieres que te hable el Tantō? | Bien, pero el tono es solo la mitad: falta cuánto interviene. |
| 5 | ¿En qué variante del español? | Tiene una sola opción (Chile): es una pantalla que no decide nada. |
| 6 | ¿Quieres un compañero de taller (Tamagotchi)? | Se guarda pero no existe. Es un detalle de estilo, no de flujo. |

Falta lo más valioso para un mangaka que conoce sus límites: **dónde se traba**. Con eso Tantō sabe dónde poner el ojo.

## Propuesta: 6 pantallas, todas con efecto visible
| # | Pregunta | Opciones | Qué cambia en la app |
|---|---|---|---|
| 1 | **¿Qué creas?** | Manga · Webtoon · Cómic · Manhua · Storyboard. Opcional: "También trabajo en…" (varias) | Motor de la Bóveda (curva dramática o desglose por planos), disciplina por defecto, dirección de lectura. |
| 2 | **¿Dónde se va a ver tu obra?** | Tomo o revista impresa · Digital por páginas · Lectura vertical (scroll) · Pantalla (animación, cine, publicidad) | Plantilla de página por defecto (B4/A5, tira vertical, 16:9) y, a futuro, formato de exportación. |
| 3 | **¿Con qué equipo trabajas?** | PC solo · PC + tableta sin pantalla · PC + tableta con pantalla · Tablet sola | Modo de pantalla y porcentaje del lienzo. "Con pantalla" se marca "próximamente" mientras no exista. |
| 4 | **¿En qué parte del proceso te cuesta más avanzar?** (elige hasta 2) | Ordenar ideas y guion · Ritmo y estructura de la historia · Repartir la página en viñetas · Perspectiva y fondos · Poses y anatomía · Entintado y acabado · Constancia y plazos | Tantō prioriza sus revisiones en esas áreas; la app abre en la pantalla que más ayuda (Bóveda o Estudio). |
| 5 | **¿Cómo quieres que te critique Tantō?** | Tono: Formal · Intermedio · Informal (chileno). Intervención: Solo cuando lo llamo · En pausas naturales · Activo | Registro de los mensajes y frecuencia con que habla. Con ejemplo en vivo de un mensaje real. |
| 6 | **¿En qué etapa estás como autor?** | Empezando · Tengo obras propias · He publicado · Trabajo con editorial o estudio | Cuánto explica Tantō los términos (beat, plano, calle) y cuán exigente es su vara. |

Sale del cuestionario (se mueve a Configuración, sin perderse):
- **Variante del español:** se asigna sola (Chile) hasta que existan otras.
- **Compañero Tamagotchi:** apagado por defecto; se activa en Configuración. La especificación lo pone en el cuestionario: requiere visto bueno de Omar.

## Pantalla final (perfil)
Muestra cada decisión con su porqué en una línea. Ejemplo: "Tantō revisará primero ritmo y viñetas porque dijiste que ahí te cuesta más". Todo editable.

## Para la demo
Programables sin tocar el esquema de Dexie: 1, 3, 5 (tono) y 6 (textos). Requieren trabajo nuevo: 2 (plantillas de página), 4 (prioridad de reglas de Tantō) y 5 (nivel de intervención).
