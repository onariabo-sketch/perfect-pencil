# Prompts listos para copiar en Claude Code

Usa uno por sesión. Al terminar cada tarea, escribe `/clear` antes de empezar la
siguiente: así cada sesión empieza liviana y gastas menos límite.

## Sesión 1 — Arranque
```
Lee CLAUDE.md y docs/especificacion_maestra_unificada.json. Después lee
docs/PLAN_PANTALLA_1.md. Resume en 5 líneas qué vas a construir este mes y haz la
Tarea 0. Antes de escribir código, dime el plan y espera mi OK.
```

## Sesión 2 en adelante
```
Lee CLAUDE.md y docs/PLAN_PANTALLA_1.md. Haz la Tarea N. Primero dime el plan en
3–5 líneas y espera mi OK. Al terminar, corre build y tests, y haz commit.
```
(Cambia N por el número de la tarea.)

## Si algo falla
```
El error es este: [pega el error]. Explícame en simple qué pasa y arréglalo con el
cambio más pequeño posible.
```

## Para revisar avance
```
¿Qué tareas de docs/PLAN_PANTALLA_1.md están terminadas y cuáles faltan? Revisa el
código, no adivines.
```

## Consejos para que rinda el límite del plan Pro
- Una tarea por sesión, no "haz toda la app".
- Si una respuesta se va por las ramas, detén y redirige en vez de dejarla seguir.
- Si llegas al límite, espera a que se renueve; no cambies de tarea a medias.
