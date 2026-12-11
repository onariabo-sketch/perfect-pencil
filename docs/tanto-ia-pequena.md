# Tantō "real, pero pequeño" — propuesta de arquitectura (aprobada por Pepe el 11-12-2026)

Fecha: 10-12-2026. Decisión base (A): Tantō combina una IA pequeña que corre dentro de la app con reglas y textos preprogramados, y emula solo lo necesario para la demo y el video.

## Analogía
Como un traductor sin conexión del teléfono: un modelo chico que vive en el equipo, sabe hacer pocas cosas y las hace sin internet. Tantō no necesita saber de todo; solo de la obra que tiene delante y de la app.

## Cuatro capas (cada una funciona sin la siguiente)
| Capa | Qué hace | Cómo | Estado |
|---|---|---|---|
| 1. Detección | Decide **qué** decir: tensión plana, beat faltante, diálogo que no cabe, personaje ausente… | Reglas deterministas | Existe (4 reglas). Se suman reglas según las áreas del onboarding. |
| 2. Redacción | Decide **cómo** decirlo, en el registro elegido | Plantillas con variaciones; la IA pequeña puede reescribir dentro de límites estrictos | Existe la versión con plantillas. |
| 3. Conversación | "Pregúntale a Tantō": preguntas sobre la obra abierta y sobre la app ("¿por qué está plana esta escena?", "¿cómo divido una viñeta?") | Búsqueda de intención sobre una base de conocimiento cerrada + datos del proyecto; la IA pequeña solo redacta la respuesta | No existe. |
| 4. Escenarios de demo | Respuestas preparadas para los proyectos de ejemplo, para que el video salga perfecto y repetible | Guiones fijos ligados a los proyectos de ejemplo | No existe. |

Si la IA pequeña no carga (equipo sin soporte, poca memoria), Tantō sigue funcionando con las capas 1, 2 y 4. Todo pasa por la interfaz `CopilotProvider` que ya existe, así que la UI no cambia.

## IA pequeña: condiciones
- Corre en el navegador con WebGPU. Chrome y Edge de escritorio la soportan; en iPad y tablets Android hay que verificarlo en un equipo real.
- Modelo de 0,5 a 1,5 mil millones de parámetros, comprimido: descarga única de unos 300 MB a 1 GB.
- Licencia que permita uso comercial (Apache 2.0, MIT o similar). Propondré 2 o 3 candidatos con la licencia verificada.
- Sin CDN externo: para la demo, el modelo se guarda dentro de la carpeta del proyecto y se sirve localmente.
- Nunca dibuja ni genera imágenes; solo texto sobre la obra del usuario.

## Orden propuesto (más resultado con menos créditos)
1. **Para el video:** capas 1, 2 y 4. Barato, sin descargas, se ve igual de convincente.
2. **Para la demo y las entrevistas:** capa 3 con IA pequeña, en PC, con un interruptor "Tantō IA (experimental)". En tablet usa las reglas.

## Honestidad en entrevistas y postulaciones
Las respuestas preparadas (capa 4) se usan para el video. En entrevistas con autores conviene decir qué parte es IA y qué parte está preprogramada: los evaluadores de fondos valoran que la validación sea real.
