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

## Todavía no
Perspectiva 0P–3P, maniquíes 3D, color y luz, exportación.
