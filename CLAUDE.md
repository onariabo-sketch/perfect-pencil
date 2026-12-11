# Perfect Pencil — instrucciones para Claude Code

## Qué es
PWA modular ("Creative OS") para mangakas, webtoon, cómic, manhua y storyboard.
Filosofía: "Exoesqueleto de Transmutación". La IA nunca dibuja ni genera arte por el
usuario; solo ordena ideas, audita la narrativa y asiste en tareas técnicas.
Especificación completa: `docs/especificacion_maestra_unificada.json`. Léela antes de
decidir algo que no esté en este archivo.

## Alcance actual: Pantalla 1 y Pantalla 2
- Pantalla 1 (Bóveda de Transmutación): construida (tareas 0 a 10); plan en `docs/PLAN_PANTALLA_1.md`.
- Pantalla 2 (Estudio de Escena): etapas 2A (lienzo y trazo), 2B (Capa Cero) y 2C (capas
  de dibujo, hasta 8, con respaldo v3) entregadas; plan en `docs/PLAN_PANTALLA_2.md`.
  Trabaja una etapa a la vez y espera la aprobación del fundador antes de pasar a la
  siguiente. Pendiente de 2C: repetir la medición de latencia con la ventana a la vista.
  Lo siguiente se elige según el orden de `docs/tareas.md`.
- No construyas Pantalla 3 (Mesa Editorial) hasta que el fundador lo pida.
- Objetivo de esta fase: una demo navegable y un video para postular a fondos (Corfo
  Semilla Inicia primero). Prioriza lo que se ve en la demo; no construyas la app completa.

## Documentos que mandan
- `docs/decisiones.md`: decisiones vigentes con etiqueta A/B/C. Si contradice a la
  especificación, manda `decisiones.md` (es más reciente); avisa la contradicción.
- `docs/tareas.md`: lista priorizada de tareas. Al cerrar una tarea, márcala y actualiza
  esta lista.
- `docs/especificacion_maestra_unificada.json`: visión completa del producto.
- Propuestas en revisión (no implementar hasta aprobación): `docs/onboarding-propuesta.md`,
  `docs/tanto-ia-pequena.md`.
- `docs/borradores/`: material desactualizado; no lo uses como fuente.

## Stack
- Vite + React + TypeScript (modo estricto).
- PWA con `vite-plugin-pwa`.
- Persistencia local con Dexie sobre IndexedDB (`src/storage/db.ts`). Sin backend.
  Para cambiar el esquema, agrega una nueva `version()` y conserva las anteriores;
  todo cambio de esquema se propone primero y espera aprobación.
- Estilos: CSS Modules. Arrastrar y soltar: @dnd-kit.
- Pruebas: Vitest para la lógica (parser, curva dramática, auditoría, dibujo).
- Respaldo: formato `.json` actual (`src/core/backup/format.ts`); no cambiarlo de formato.
- NO agregar Supabase, APIs de IA de pago, CDNs ni servicios con costo sin aprobación
  explícita. Sin dependencias nuevas sin pedir permiso y explicar por qué.

## Reglas de producto que no se rompen
1. Sin smartphones. Diseñar solo para tablet (≥ 768 px) y PC. En pantallas más
   pequeñas, mostrar un aviso de que la app es para tablet o computador.
2. La IA nunca genera arte ni usa obra ajena. Todo es asistencia sobre material del usuario.
3. El copiloto Tantō no adula, no simula afecto, no se mete en la vida personal.
   Critica la obra con precisión y se calla si detecta fatiga o flujo (Stealth Mode).
4. Todo lo asistido debe ser editable y reversible por el usuario.
5. Proyecto 100 % separado del libro "Las Casas: La Casa Cero". No mencionarlo en la app.

## Idioma
- Interfaz en español (Chile) por defecto, con textos centralizados en `src/i18n/`.
- Decidido: varios idiomas y jergas regionales, con una preferencia por defecto y otra
  por proyecto. Aún no se construye; no cierres el diseño a un solo idioma.
- Todo texto visible sin erratas. Nunca "la autora": usa "el fundador" o lenguaje neutro.
- Código, nombres de variables y commits en inglés.

## Copiloto Tantō
- Hoy: reglas deterministas detrás de `CopilotProvider` (`src/core/copilot/`).
- Decidido: Tantō será "real, pero pequeño" (IA pequeña local + reglas + textos
  preprogramados). El diseño técnico está en revisión: no agregues modelos ni librerías
  de IA hasta que se apruebe.
- Personalidad: asertivo, con criterio propio, no condescendiente. El Tamagotchi es una
  forma más cercana de Tantō, no un módulo aparte.

## Forma de trabajar
- Antes de escribir código: plan de máximo 15 líneas con los archivos exactos a tocar.
  Espera un "sí".
- Cambios pequeños y atómicos por archivo; no reescribas archivos completos si basta
  editar. No toques archivos fuera del plan.
- Después de cada tarea: `npm run build` y `npm test` deben pasar. Reporta el resultado
  real (cuántos tests, errores) y prueba la vista en el navegador cuando cambie la UI.
- Commit al cerrar cada tarea, con mensaje descriptivo.
- Si algo es ambiguo, pregunta; no inventes requisitos.
- No construyas nada (C) ni `optional_unconfirmed`. No cambies decisiones (A).
- Los usuarios (Pepe y Omar) no son programadores: explica en lenguaje simple qué
  cambió y qué deben decidir.
- Una sesión por tarea grande. Al cerrar una tarea, actualiza `docs/tareas.md` y
  `docs/ESTADO.md`, di cuál es la siguiente tarea de la lista y recomienda seguirla en
  una sesión nueva (ofrécete a abrirla). Tareas chicas pueden seguir en la misma sesión.
