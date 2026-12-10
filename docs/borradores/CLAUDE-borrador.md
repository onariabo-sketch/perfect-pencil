# Perfect Pencil — reglas para Claude Code

PWA modular para mangakas y creadores de webtoon, manhua, cómic y storyboard. Flujo central: guion → storyboard → escenas dibujables. Dispositivos: tablets (iPad, Android, Huawei) y PC. Celulares excluidos.

## Reglas que no se negocian
1. Autoría 100 % humana. La IA nunca dibuja ni genera arte: organiza, estructura, asiste en perspectiva y bloqueo, y cuestiona.
2. Cero backend, cero LLM, cero servicios de pago. Todo corre local en el navegador.
3. El copiloto Tantō usa reglas deterministas detrás de la interfaz `CopilotProvider`. La UI nunca importa una implementación concreta.
4. Etiquetas: (A) decisión firme de Omar, (B) propuesta aceptada, (C) sin confirmar. Nada (C) se construye ni se asume. Ver `docs/decisiones.md`.
5. Todo texto visible en español de Chile, sin erratas. Nunca "la autora": usar "el fundador" o lenguaje neutro.
6. Presupuesto $0 en infraestructura y APIs hasta el 25-12-2026. Cero usuarios de pago.

## Stack fijo (no agregar dependencias sin aprobación)
Vite · React 19 · TypeScript estricto · vite-plugin-pwa · Dexie/IndexedDB (fuente única de verdad local) · CSS Modules · Vitest · @dnd-kit. Sin CDNs externos. Offline total.
Excepción autorizada: `fflate` (MIT) para el respaldo `.perfectpencil`, solo si el repo no tiene ya una librería ZIP.
Lighthouse no se instala: se mide a mano en Chrome DevTools.

## Forma de trabajar
- Antes de escribir código: plan de máximo 15 líneas con los archivos a tocar. Esperar confirmación.
- Cambios atómicos por archivo. Prohibido reescribir archivos completos si basta con editar.
- No tocar archivos fuera del plan aprobado. No renombrar ni mover sin pedirlo.
- Si algo es ambiguo o falta información, preguntar; no inventar.

## Definición de terminado (cada entrega)
- `npx tsc --noEmit` sin errores.
- `npx vitest run` en verde; tests nuevos para lógica nueva (reglas de Tantō, esquema Dexie, conversión de viñetas).
- `npm run build` correcto y la app funciona sin red (service worker activo, recarga offline).
- Ergonomía táctil: áreas táctiles ≥ 44 px; nada depende de hover.
- Reportar al final: archivos tocados, comandos ejecutados y su resultado real.

## Lienzo por modo de hardware
| Modo | Lienzo |
|---|---|
| Solo PC | 50–55 % (3 paneles) |
| PC + tableta sin pantalla | 75 % |
| PC + tableta con pantalla | Monitor al 55 % + segunda ventana sincronizada solo con el lienzo |
| Solo tableta | 92–95 %, paneles en cajones, barra flotante de 5 herramientas |

Estado y pendientes: `docs/ESTADO.md`. Decisiones: `docs/decisiones.md`. Prompts maestros: `prompts/`.
