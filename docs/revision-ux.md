# Revisión de funciones y diseño UX/UI (18-12-2026)

Pedido de Omar el 18-12-2026: revisar la app punto por punto, ver qué le falta y qué la
haría perfecta, y llevar a la app la forma de trabajar de Claude (cómo avisa, cómo muestra
lo que hace y cómo deja decidir a la persona), sobre todo en Tantō y en las herramientas
asistidas. No se copia la marca ni el logo de Claude: solo la manera de trabajar.

Revisado leyendo el código de `main` (commit cf1b69c). No se probó en un navegador ni en
tablet: esa prueba sigue pendiente (tarea 3.4).

## La forma de trabajar que se lleva a la app

| # | Principio | Cómo está hoy | Qué cambia en este PR | Qué queda por decidir |
|---|---|---|---|---|
| 1 | **Dice lo que va a hacer antes de hacerlo** | Regenerar escenas o planos pide confirmación y avisa que se puede deshacer | Nada | — |
| 2 | **Muestra el estado mientras trabaja** | Tantō revisa en silencio; no se sabe si ya revisó el último cambio | El panel de Tantō dice «Revisando la obra…» mientras revisa | Hecho el 18-12-2026: la plumilla del Tamagotchi pone cara de «pensando» con tres gotas de tinta |
| 3 | **Dice qué revisó** | El panel muestra observaciones o «Sin observaciones», sin decir sobre qué | El panel dice «Revisé 8 escenas y 24 planos.» | — |
| 4 | **Dice qué hace y qué no hace** | No hay una línea que explique el papel de Tantō | El panel abre con: «Reviso la estructura, el ritmo y los diálogos del guion. No dibujo ni cambio la obra: cada observación la decides tú.» | — |
| 5 | **Lo asistido se deshace desde el mismo aviso** | Generar escenas o planos queda en el historial, pero el aviso «Se generaron N…» no ofrece deshacer | El aviso trae un botón «Deshacer», visible mientras el resultado sigue intacto | Hecho el 18-12-2026: «Ajustar muñecos al boceto» también ofrece «Deshacer» en su aviso |
| 6 | **Pregunta poco y deja decidir** | Tantō no cambia nada por su cuenta: solo «Ir a la escena» y «Descartar» | Nada | — |
| 7 | **Sabe callarse** | Modo Sigilo después de 3 descartes seguidos | Nada | Hecho el 18-12-2026: «No avisar esto aquí» calla un solo tipo en el proyecto, con «Volver a avisar»; el Modo Sigilo sigue igual |
| 8 | **Aprende de la respuesta** (retroalimentación) | Recuerda lo descartado y el registro elegido | Nada | Hecho el 18-12-2026: lo que usas sube y lo que descartas baja, como máximo un puesto |
| 9 | **Es honesto cuando no está seguro** | Si no reconoce el guion, lo dice y divide por párrafos | Nada | — |
| 10 | **Lo más importante primero** | Las observaciones salen en el orden de las reglas | Nada | Hecho el 18-12-2026: beats que faltan, tensión plana, diálogo que no cabe, personaje ausente |

Omar aprobó la revisión el 18-12-2026 y las 5 propuestas se hicieron en un segundo PR. Las
preferencias de Tantō (tipos callados y uso) se guardan por proyecto y viajan en el respaldo, que
sigue en v3 (los respaldos antiguos se leen igual).

## Qué falta para subir las opciones de ganar un fondo

Ordenado por impacto en la postulación (ver `docs/tareas.md`):

1. **Probar la app a mano y grabar el video (3.4 y 4.1b).** Todo lo de dibujo (1.7 a 1.13), el
   Tamagotchi y el ícono están en `main` sin prueba a mano. Un jurado ve el video, no las pruebas
   automáticas.
2. **Onboarding de 6 preguntas (2.2).** Aprobado el 11-12-2026 y sin construir. Es lo primero
   que ve cualquiera que abra la demo.
3. **Tantō «real, pero pequeño» (2.4).** La diferencia frente a otras apps de dibujo es Tantō;
   hoy son 4 reglas fijas. Para la demo basta con lo de este PR, pero el plan del fondo debe
   decir cuándo llega la IA pequeña.
4. **Carga inicial más rápida (3.2).** El archivo principal pesa unos 530 KB; una demo lenta
   en el primer clic resta.
5. **Biblioteca con miniaturas y búsqueda (1.4).** La primera pantalla se ve vacía sin
   miniaturas.
6. **One-pager sin campos «[POR CONFIRMAR]» (4.2).** Precio, mercado, monto y equipo.

## Lo que hace este PR

- `src/core/copilot/review.ts`: cuenta qué revisó Tantō (escenas y planos).
- `src/features/copilot/formatReview.ts` y su prueba: la frase «Revisé…».
- `src/features/copilot/useCopilot.ts`: sabe si está revisando y qué revisó la última vez.
- `src/features/copilot/CopilotPanel.tsx` y `Copilot.module.css`: línea de alcance y estado.
- `src/features/narrative/useSceneGeneration.ts`, `SceneGenerationBar.tsx`,
  `src/features/storyboard/useShotGeneration.ts` y `GenerationBar.tsx`: botón «Deshacer» en el
  aviso de generación.
- `src/i18n/es-CL.ts`: los textos nuevos.

Sin dependencias nuevas, sin cambiar las tablas ni el respaldo (sigue en v3).
