# Identidad visual de Perfect Pencil (tarea 3.1)

Fecha: 17-12-2026. Estado: **aplicada en el PR 8; falta la prueba a mano de Omar.** Omar eligió
una dirección propia el 17-12-2026, en vez de las tres de `docs/estilo-propuesta.md`.

Vista previa: `docs/identidad-visual/vista-previa.png` (maqueta del ícono, la paleta y los
componentes; no es una captura de la app). Ícono: `docs/identidad-visual/icono-512.png`.
Animación: `docs/identidad-visual/icono-animado.gif`.

## Pedido de Omar
- **Ícono:** una plumilla G de mangaka (corrección del mismo día: no una pluma de ave), de la que
  solo se ve la parte delantera, como si saliera en parte del cuadro, con tinta de efecto holograma
  animado como un GIF. Segunda corrección del mismo día: la plumilla y la tinta se veían planas;
  pidió **volumen y perspectiva**, un estilo más urbano, **como grafiti de un artista con
  trayectoria**, la forma de los íconos de apps actuales (**cuadrado de esquinas redondeadas**) con
  **borde dorado**, la plumilla **plateada con un patrón complejo grabado en el metal**, y que el
  holograma actúe como **reflejo de luces que están a la distancia**.
- **Jade oscuro y reflectante:** la mayoría de las herramientas y el contorno.
- **Dorado anaranjado, también con efecto prisma:** las partes importantes y lo que señala el
  asistente (Tantō).
- **Prisma con todo el abanico de colores:** las recompensas (proyecto terminado, méritos).
- Elegante y llamativo, sin caer en lo vulgar.

## Cómo se cumple sin exagerar
- Cada color tiene **un solo trabajo**, para que el dorado y el prisma sigan siendo especiales.
- El «reflejo» es una banda fina de luz (`--sheen-soft`, `--jade-sheen`, `--gold-sheen`), nunca un
  brillo difuso ni neón.
- El prisma se reserva para recompensas. Su único movimiento es un barrido lento al aparecer, una
  sola vez, y se apaga si el equipo pide menos movimiento (`prefers-reduced-motion`).
- La hoja de dibujo sigue blanca y la paleta del pincel no cambia: son colores del autor, no de la
  interfaz.

## Variables (todas en `src/styles.css`)
| Variable | Color | Uso |
|---|---|---|
| `--bg` | `#0a1412` | fondo (noche con tinte jade) |
| `--surface-1` / `--surface-2` | `#101d1a` / `#172925` | paneles / campos y botones |
| `--border` | `#24403a` | bordes |
| `--text` / `--text-muted` | `#e7f0ed` / `#9fb5af` | texto / texto secundario |
| `--accent` | jade `#3fb894` | herramientas, selección, contornos |
| `--important` / `--important-fill` | dorado `#e39a3b` / brillo dorado | el botón que importa en cada pantalla |
| `--assistant` | dorado claro `#f7c873` | lo que señala Tantō |
| `--reward` | prisma | recompensas y méritos (clases `.pp-reward` y `.pp-reward-text`) |
| `--danger` | `#f2877d` | borrar y errores |
| `--layer0` | `#2e86de` | Capa Cero y vínculos (ayuda de dibujo, fuera de la paleta) |

Contraste (WCAG): texto 16,1 · secundario 8,0 sobre paneles · jade como texto 7,0 · texto sobre
jade 7,7 · texto sobre dorado 6,7 a 8,0 · dorado de Tantō 11,1 · peligro 7,0. Todos pasan AA.

## Dónde se ve
- El botón principal de cada pantalla o diálogo (por ejemplo, «Nuevo proyecto»): dorado.
- Franja del Modo Demo: dorada, con su propia variable, para que no parezca un error.
- Tantō: nombre, borde de cada observación, punto de la barra superior y el resaltado de lo que
  señala, en dorado.
- Herramienta activa, pestañas, capas elegidas y bordes de foco: jade, con un brillo fino arriba.
- Barra superior: el ícono junto al nombre y una línea de luz jade abajo.

## Ícono
- **Forma:** cuadrado de esquinas redondeadas con un borde dorado metálico (brillo arriba a la
  izquierda, sombra fina adentro y afuera), como los íconos de apps de hoy.
- **Escena en perspectiva real:** el script arma la escena en 3D y la proyecta con una cámara. Un
  muro de hormigón con juntas de paneles se aleja hacia la izquierda; sobre el muro, de noche, las
  luces de la ciudad desenfocadas (rosa, ámbar, menta, celeste, violeta, dorado y jade).
- **Plumilla G plateada:** una lámina de metal curvada (el lomo redondo de la plumilla G), con punta
  larga, ranura, orificio de respiración, el grosor del metal en los bordes y sombreado de cromo
  (refleja el cielo, el resplandor del horizonte y el farol). Lleva grabado un guilloché (líneas
  entrelazadas, como en los billetes y relojes finos) y dos volutas junto al orificio. Viene hacia
  quien mira desde fuera del cuadro, arriba a la derecha: crece con la perspectiva y el marco la
  corta, así que solo se ve la parte delantera. Toca el muro con la punta y proyecta sombra.
- **Tinta estilo grafiti:** el trazo es una onda con presión (fina, llena, fina) que termina en la
  punta. Tiene profundidad de letra de grafiti (cara cercana jade y cara lejana jade oscuro), tinta
  negra brillante con un reflejo blanco, chorreones que caen y un poco de rocío alrededor.
- **El holograma son reflejos:** cada luz lejana se refleja como una línea de su color sobre el
  cromo de la plumilla y como un brillo de su color sobre la tinta mojada.
- **Estático y animado:** las pantallas de inicio de iPad, Android y PC no animan los íconos, así
  que el ícono instalado es estático. La animación se ve dentro de la app, en la bienvenida y en la
  barra superior de la biblioteca (`public/icon-animated.svg`, con CSS): cada luz titila a su ritmo
  y su reflejo en la plumilla y en la tinta titila con ella, y un destello recorre el metal, en un
  ciclo de 4 s. Se detiene si el equipo pide menos movimiento. Dentro de un proyecto la barra usa el
  ícono quieto, para no distraer.
- **Variantes:** el ícono «maskable» de Android no lleva borde, porque Android recorta con su propia
  forma; la punta y la plumilla quedan dentro de la zona segura. El de Apple llena las esquinas de
  dorado, porque iOS redondea por su cuenta.

`npm run icons` escribe `public/icon.svg`, `public/favicon.svg`, `public/icon-maskable.svg` y
`public/icon-animated.svg`, y genera los PNG (64, 192 y 512; «maskable» de 192 y 512; Apple de
180). Con `npm run icons -- --gif` también escribe el GIF (necesita ImageMagick). Para los PNG usa el
renderizador `@resvg/resvg-js` si está instalado; **no es dependencia del proyecto**: el script
dice cómo instalarlo sin guardarlo. Los PNG ya van en el repositorio.

## Pendiente
- No hay pantalla de logros todavía; las clases de recompensa quedan listas para cuando exista.
- Los colores de las ayudas sobre la hoja (selección, recorte, regla, muñecos) no cambiaron.
- Probar a mano en el iPad y en PC: ícono instalado, botones dorados, Tantō y la franja demo, y
  ver la animación del ícono en un navegador real (aquí solo se revisó en el GIF y en imágenes).
- Los SVG del ícono pesan unos 175 KB cada uno por el detalle de la escena; si la barra superior
  se siente lenta en el iPad, se puede cambiar por el PNG.
