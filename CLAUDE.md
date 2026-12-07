# Perfect Pencil — instrucciones para Claude Code

## Qué es
PWA modular ("Creative OS") para mangakas, webtoon, cómic, manhua y storyboard.
Filosofía: "Exoesqueleto de Transmutación". La IA nunca dibuja ni genera arte por el
usuario; solo ordena ideas, audita la narrativa y asiste en tareas técnicas.
Especificación completa: `docs/especificacion_maestra_unificada.json`. Léela antes de
decidir algo que no esté en este archivo.

## Alcance actual: Pantalla 1 y Pantalla 2
- Pantalla 1 (Bóveda de Transmutación): construida; plan en `docs/PLAN_PANTALLA_1.md`.
- Pantalla 2 (Estudio de Escena): autorizada por el fundador. Plan por etapas en
  `docs/PLAN_PANTALLA_2.md`. Trabaja una etapa a la vez y espera la aprobación del
  fundador antes de pasar a la siguiente.
- No construyas Pantalla 3 (Mesa Editorial) hasta que el fundador lo pida.

## Stack
- Vite + React + TypeScript (modo estricto).
- PWA con `vite-plugin-pwa`.
- Persistencia local con IndexedDB (librería `idb` o `dexie`). Sin backend todavía.
- Estilos: CSS Modules o Tailwind; elegir uno y mantenerlo.
- Pruebas: Vitest para la lógica (parser, curva dramática, auditoría).
- NO agregar Supabase, APIs de IA de pago ni servicios con costo sin aprobación explícita.

## Reglas de producto que no se rompen
1. Sin smartphones. Diseñar solo para tablet (≥ 768 px) y PC. En pantallas más
   pequeñas, mostrar un aviso de que la app es para tablet o computador.
2. La IA nunca genera arte ni usa obra ajena. Todo es asistencia sobre material del usuario.
3. El copiloto Tantō no adula, no simula afecto, no se mete en la vida personal.
   Critica la obra con precisión y se calla si detecta fatiga o flujo (Stealth Mode).
4. Todo lo asistido debe ser editable y reversible por el usuario.
5. Proyecto 100 % separado del libro "Las Casas: La Casa Cero". No mencionarlo en la app.

## Idioma
- Interfaz en español (Chile) por defecto, con textos centralizados en un archivo de
  traducciones para luego sumar otros dialectos y registros (formal/intermedio/informal).
- Código, nombres de variables y commits en inglés.

## Copiloto en el prototipo (sin costo)
El parser de guion y la auditoría del Tantō deben funcionar SIN modelo de lenguaje:
reglas y heurísticas deterministas (formato de guion, conteo de diálogo, beats faltantes,
tensión plana). Dejar una interfaz `CopilotProvider` para enchufar un LLM más adelante.

## Forma de trabajar
- Antes de un cambio grande, explica el plan en 3–5 líneas y espera confirmación.
- Cambios pequeños y verificables. Después de cada tarea: `npm run build` y
  `npm test` deben pasar.
- Commit al cerrar cada tarea, con mensaje descriptivo.
- Si algo de la especificación es ambiguo, pregunta; no inventes requisitos.
- Los puntos marcados `optional_unconfirmed` en la especificación NO se construyen.
