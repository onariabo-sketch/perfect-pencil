# Plan de construcción — Pantalla 2: Estudio de Escena

Autorizada por el fundador el 07-12-2026. Se construye por etapas; cada etapa se prueba
en el navegador, se commitea y espera la aprobación del fundador antes de seguir.

Reglas de todas las etapas:
- Solo tablet (≥ 768 px) y PC. Sin servicios de pago; todo local.
- Todo lo asistido es editable y se puede deshacer.
- Nada marcado `optional_unconfirmed` en la especificación.
- Textos en el archivo de traducciones. Tests para la lógica geométrica.

## Etapa 2A — Lienzo y trazo
- Lienzo 2D con Pointer Events: lápiz con presión, tacto y mouse.
- Pincel y borrador básicos, grosor y color.
- Deshacer y rehacer, con gestos de 2 y 3 dedos en tablet.
- Zoom y desplazamiento con dos dedos o con la rueda.
- Respeta los modos de pantalla: PC solo 50–55 %, PC + tableta sin pantalla 75 %,
  tablet sola 92–95 % con una barra flotante mínima de 5 herramientas.
- Guardado local del dibujo por proyecto; entra al respaldo de exportar/importar.
- Medir la latencia del trazo y reportarla; si es alta, proponer optimizaciones.

### Entregado (2A)
- Pestañas Bóveda / Estudio en la barra superior; el Estudio dibuja sobre una página A4
  (2100 × 2970 unidades). Los trazos se guardan como vectores (puntos con presión).
- Pincel y borrador, 4 grosores rápidos más un deslizador, 6 colores y un selector libre.
- Deshacer y rehacer: botones, Ctrl+Z, Ctrl+Shift+Z o Ctrl+Y, toque de 2 dedos (deshacer)
  y de 3 dedos (rehacer). Historial de la sesión, hasta 200 pasos. "Borrar todo" pide
  confirmación y también se puede deshacer.
- Zoom y desplazamiento: pellizco con dos dedos, Ctrl + rueda, rueda sola para desplazar,
  botón central o Shift+Alt + arrastre, botones − / % / + y "Ajustar página". Si la
  ventana cambia de tamaño y la página queda fuera de vista, se vuelve a encuadrar.
- Lápiz: el grosor sigue la presión. Cuando se usa el lápiz, el dedo deja de dibujar
  (rechazo de la palma); un segundo dedo cancela el trazo en curso.
- Modo Tablet sola: barra flotante con 5 herramientas (Pincel, Borrador, Grosor y color,
  Deshacer, Rehacer). Se arrastra en vertical y cambia de mano; su posición se recuerda.
  El lazo y la perspectiva se suman en etapas posteriores.
- Guardado automático por proyecto (tabla `drawings`, Dexie v6). El respaldo pasa a la
  versión 2 con el dibujo incluido; los archivos de la versión 1 se siguen importando.

### Latencia medida (2A)
Desde el evento del puntero hasta el cuadro siguiente, del lado de la app (no incluye
el sistema operativo ni la pantalla). Con `?latency` en la URL se ve el panel de medición.
- Trazo en vivo: mediana 9,1 ms, p95 16,0 ms, máximo 17,1 ms. Costo del manejador:
  mediana 0,4 ms, máximo 1,3 ms. Está dentro de un cuadro a 60 Hz.
- Repintado completo (zoom, desplazamiento, deshacer): 100 trazos 4,7 ms; 300 trazos
  11,0 ms; 1000 trazos 38,5 ms.
- Optimizaciones propuestas para páginas muy cargadas: mostrar un mapa de bits en caché
  transformado por CSS durante el gesto y repintar al terminar; caché por mosaicos;
  eventos predichos (`getPredictedEvents`) para adelantar la punta del trazo.

## Etapa 2B — Capa Cero (viñetación gestual)
Solo para proyectos de Manga, Webtoon, Cómic y Manhua.
- El usuario traza a mano alzada líneas rectas, diagonales o semicírculos sobre una capa
  especial; la app las convierte en contenedores de viñeta (polígonos vectoriales) con
  calles editables y orden de lectura (derecha a izquierda en Manga).
- Cada viñeta es una máscara de recorte independiente.
- Mover vértices, cambiar el ancho de calle, borrar y rehacer viñetas.
- Conexión con la Pantalla 1: las escenas de la curva dramática se asignan a páginas y
  viñetas.
- Tests de la detección geométrica: páginas de 3, 4 y 6 viñetas, diagonales y viñeta
  inclinada.

### Entregado (2B)
- Interruptor "Capa Cero" en la barra del Estudio (y sexto botón en la barra flotante del
  modo Tablet sola). No aparece en Storyboard.
- Cada trazo en la Capa Cero se ajusta a una recta o a un arco; un garabato se rechaza
  con un aviso. El corte divide las viñetas que atraviesa (o la que está bajo su centro);
  un corte que dejaría una viñeta diminuta también se rechaza.
- Modelo: árbol de cortes guardado con el dibujo (`layer0`). Las viñetas se calculan;
  borrar una viñeta quita su corte y la vecina recupera el espacio. Todo pasa por el mismo
  deshacer/rehacer; un arrastre del deslizador de calle cuenta como un solo paso.
- Calle editable (0–120 unidades), margen de página fijo de 90 unidades.
- Orden de lectura por filas: derecha a izquierda en Manga, izquierda a derecha en
  Cómic, Manhua y Webtoon. Número en la esquina donde empieza la lectura.
- Tiradores azules en los extremos de cada corte (y en el centro de los arcos) para
  moverlo; las viñetas vecinas se ajustan.
- Máscara de recorte: un trazo nuevo que empieza en una viñeta queda dentro de ella.
- Cada viñeta puede llevar una escena de la curva dramática de la Pantalla 1; al dividir
  una viñeta, ambas mitades conservan la escena.
- Respaldo: el dibujo viaja con su Capa Cero; el formato sigue en la versión 2.
- Webtoon usa por ahora la misma página A4; la tira vertical queda para otra etapa.
- Corregido de paso: tras un remontaje del lienzo (cambio de modo de pantalla) el
  repintado completo podía quedar bloqueado.

## Etapa 2C — Capas de dibujo (aprobada por Pepe el 10-12-2026)
Objetivo: capas funcionales en la demo (decisión A); el video no necesita mostrarlas todas.

Comportamiento:
- Panel de capas al costado del Estudio; en modo Tablet sola, un cajón que se abre y cierra.
- Hasta 8 capas. Nombre por defecto "Capa 1", "Capa 2"… (editable).
- Crear, borrar (con confirmación), renombrar, reordenar arrastrando (@dnd-kit), ocultar,
  bloquear y opacidad. Áreas táctiles de al menos 44 px y foco visible.
- Se dibuja en la capa activa; el borrador solo borra en esa capa. Si está bloqueada u
  oculta, no dibuja y muestra un aviso discreto.
- Todo pasa por deshacer/rehacer; un arrastre del deslizador de opacidad cuenta como un paso.
- La Capa Cero sigue aparte y siempre encima; no cuenta entre las 8.
- Compatibilidad: un dibujo guardado sin capas se abre como "Capa 1". No cambian las tablas
  de Dexie (el dibujo es un solo registro por proyecto).

Archivos:
1. `src/core/studio/types.ts`: tipo de capa (id, nombre, visible, bloqueada, opacidad,
   trazos), capa activa, `MAX_LAYERS = 8`, `emptyDrawing` con una capa.
2. `src/core/studio/layers.ts` (nuevo): normalizar dibujos sin capas; crear, borrar, mover,
   ocultar, bloquear, opacidad, renombrar. Funciones puras.
3. `src/core/studio/history.ts`: trazo y "borrar todo" sobre la capa activa.
4. `src/core/studio/validate.ts`: acepta dibujos con y sin capas.
5. `src/core/backup/format.ts`: `FORMAT_VERSION = 3`, lee 1, 2 y 3; normaliza al importar.
6. `src/storage/projects.ts`: `getDrawing` normaliza dibujos antiguos.
7. `src/features/studio/render.ts`: cada capa en su propio lienzo fuera de pantalla,
   combinadas con su opacidad; borrador confinado a su capa.
8. `src/features/studio/DrawingCanvas.tsx`: trazo en vivo sobre la capa activa.
9. `src/features/studio/useDrawing.ts`: acciones de capas con deshacer.
10. `src/features/studio/LayersPanel.tsx` + CSS Module (nuevos).
11. `src/features/studio/StudioView.tsx` (y la barra flotante si hace falta): ubicación del panel.
12. `src/i18n/es-CL.ts`: textos.
13. Tests: normalización, límites, bloqueo, respaldo v2 → v3.

Verificación: `npm run build`, `npm test`, latencia con `?latency` (comparar con 2A:
mediana 9,1 ms) y prueba en el navegador a 1280 px y en modo Tablet sola. Al terminar:
anotar "Entregado (2C)" aquí, actualizar `docs/ESTADO.md` y `docs/tareas.md` (1.1), commit.

### Entregado (2C)
- Panel "Capas" a la derecha del lienzo en PC (y en PC + tableta). En modo Tablet sola,
  una pestaña "Capas · <capa activa>" en el borde abre un cajón; la pestaña y el cajón van
  al lado contrario de la barra flotante, que sigue con sus botones de siempre.
- Hasta 8 capas ("1 de 8"). "Nueva capa" la crea justo encima de la activa, con el primer
  nombre libre ("Capa 2", "Capa 3"…). Renombrar (máximo 40 caracteres; un nombre vacío se
  ignora). Borrar pide confirmación; la última capa no se puede borrar.
- Cada fila: asa para arrastrar (@dnd-kit, también con teclado), nombre (tocarlo elige la
  capa activa), ojo (ocultar/mostrar) y candado (bloquear). Debajo, para la capa activa:
  opacidad 0–100 %, Renombrar y Borrar capa. Todo de 44 px o más y con foco visible.
- Se dibuja solo en la capa activa y el borrador solo borra en ella. En una capa bloqueada
  u oculta el trazo no empieza, el cursor cambia y aparece un aviso discreto (en tacto,
  solo si no fue un gesto de dos dedos).
- El botón "Borrar todo" de la barra pasa a llamarse **"Vaciar capa"**: borra los trazos de
  la capa activa (no de toda la página) y no funciona en una capa bloqueada. Se cambió el
  nombre para no confundirlo con "Borrar capa" del panel, que elimina la capa.
- Deshacer/rehacer cubre crear, borrar, renombrar, reordenar, ocultar, bloquear y opacidad;
  un arrastre de la opacidad es un solo paso. Elegir la capa activa no es un paso.
- La Capa Cero sigue aparte, siempre encima de todas las capas, y no cuenta entre las 8.
- Compatibilidad: un dibujo guardado antes de 2C se abre como "Capa 1" (probado en el
  navegador con un dibujo antiguo guardado a mano). Las tablas de Dexie no cambiaron.
- Respaldo en versión 3 con las capas; se siguen leyendo las versiones 1 y 2. Al exportar,
  un dibujo antiguo sale ya convertido a capas.
- Pintado: la página se arma con tres imágenes guardadas en memoria (capas de abajo, capa
  activa y capas de arriba con los bordes de la Capa Cero). Mientras se dibuja solo se
  repinta la capa activa, así el costo del trazo no crece con el número de capas.

### Latencia medida (2C)
Medida el 10-12-2026 con `?latency`, el navegador a la vista (61 cuadros por segundo),
página de 1280 × 800 en modo PC solo y 10 trazos de 60 muestras cada 8 ms por medición
(600 muestras). Misma medida que en 2A: desde el evento del puntero hasta el cuadro siguiente.

| Caso | Mediana | p95 | Máximo |
|---|---|---|---|
| 2A, sin capas (referencia) | 9,1 ms | 16,0 ms | 17,1 ms |
| 1 capa | 8,4 ms | 15,9 ms | 21,4 ms |
| 2 capas, dibujando en la de arriba | 8,4 ms | 16,0 ms | 23,4 ms |
| 4 capas, dibujando en la de arriba | 8,6 ms | 16,0 ms | 22,8 ms |
| 4 capas, dibujando en una del medio (dos veces) | 8,7–8,8 ms | 16,0–16,1 ms | 23,3–26,2 ms |

- La mediana y el p95 quedan iguales a los de 2A: las capas no hacen más lento el trazo.
- El máximo sube 5–9 ms, siempre por debajo de dos cuadros. Mientras se medía, el navegador
  de pruebas mostró pausas propias de hasta 28 ms entre cuadros, así que parte de ese máximo
  viene del entorno y no de la app. Conviene repetir la medición en una tablet real.
- Costo agregado por cuadro (repintar la punta del trazo y apilar las tres imágenes):
  0,6 ms con 1 capa y 1,3–1,7 ms con 8 capas y 320 trazos. Repintado completo con 8 capas
  y 320 trazos: 9,2 ms.

## Tarea 1.2 — «Dibujar esta escena» (aprobada por Pepe el 10-12-2026)

### Entregado (1.2)
- Cada tarjeta de escena (Curva Dramática) y de plano (Storyboard) tiene una miniatura, su
  estado y el botón «Dibujar esta escena» o «Dibujar este plano».
- El botón abre el Estudio en una **hoja propia** de esa escena o plano, separada de la
  página general del proyecto. Arriba, una franja muestra el contexto: número y título de
  la escena, tensión y resumen; o número de plano, tipo, cámara, duración, encabezado y
  diálogo. La franja tiene «← Volver a la Bóveda» y la casilla «Entintado».
- Estado: «Sin empezar» (hoja vacía), «Boceto» (tiene trazos) y «Entintado» (lo marca el
  usuario y lo puede desmarcar; solo se puede marcar si hay trazos).
- La miniatura se dibuja al momento desde los trazos (no se guarda como imagen); los
  trazos finos se engruesan un poco solo en la miniatura para que se vean.
- Al volver, la Bóveda muestra la tarjeta recién dibujada y la destaca un momento.
- La pestaña «Estudio» de arriba sigue abriendo la página general del proyecto.
- Datos: las hojas se guardan en el mismo registro del dibujo del proyecto (las tablas de
  Dexie no cambian) y viajan en el respaldo como campo opcional (sigue en la versión 3).
  Si se borra una escena o un plano, su hoja queda guardada: al deshacer el borrado vuelve.
- Las hojas usaban la página A4 hasta la tarea 1.3; desde entonces nacen con la plantilla de su disciplina.
- Riesgo: todas las hojas de un proyecto viven en un solo registro; con muchas escenas muy
  dibujadas el guardado se hará más lento. Cuando se apruebe el esquema único de Dexie,
  pasarán a su propia tabla.

## Tarea 1.3 — Plantillas de página (aprobada por Pepe el 10-12-2026)

### Entregado (1.3)
- Cinco formatos: B4 (2570 × 3640) y A5 (1480 × 2100) para manga, A4 (2100 × 2970), tira
  vertical (1600 × 9600, de 1 de ancho por 6 de largo) y 16:9 (2880 × 1620). Las medidas de
  papel van en décimas de milímetro, igual que la A4 de antes.
- Formato por defecto de una página nueva: Manga B4; Webtoon y Manhua, tira vertical (la
  especificación dice «vertical o paginado»); Cómic A4 (medida europea); Storyboard 16:9,
  incluidas las hojas de cada plano.
- Selector «Formato de página» arriba del panel de Capas (al costado en PC, en el cajón en
  modo Tablet sola). Solo se cambia con la página en blanco (sin trazos ni Capa Cero); si
  no, aparece bloqueado con una nota. El cambio es un paso de deshacer y la vista se ajusta
  a la nueva página.
- La tira vertical se abre a buen tamaño mostrando su comienzo (como si midiera 1,5 anchos)
  y se recorre desplazando; en las tarjetas de la Bóveda se ve solo su parte de arriba.
- Datos: cada dibujo ya guardaba su ancho y alto, así que no cambian las tablas de Dexie ni
  el respaldo (sigue en v3). Los dibujos A4 que ya existían se abren igual.
- Código: `src/core/studio/templates.ts`; pruebas en `templates.test.ts` y `studio.test.ts`.
- Pendiente: el corte de la tira en archivos numerados al exportar (Pantalla 3) y otras
  proporciones de storyboard (2.39:1, 4:3) o la medida de cómic americano si Omar las pide.

## Todavía no
Perspectiva 0P–3P, maniquíes 3D, color y luz, exportación.
