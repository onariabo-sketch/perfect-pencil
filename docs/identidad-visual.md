# Identidad visual de Perfect Pencil (tarea 3.1)

Fecha: 17-12-2026. Estado: **en `main` desde el 17-12-2026 (unida con los PR 8 y 9); falta la prueba a mano de Omar.**
El ícono nuevo del 18-12-2026, hecho según el boceto a mano de Omar (lapicero entero, firma urbana
de pulso, «FIN» y flecha, horizonte con ventana y tintero, Día y Noche), **está en `main` desde el
18-12-2026** (PR 10), unido a pedido de Omar. Omar eligió
una dirección propia el 17-12-2026, en vez de las tres de `docs/estilo-propuesta.md`.

Vista previa: `docs/identidad-visual/vista-previa.png` (maqueta del ícono, la paleta y su
proporción en la interfaz; no es una captura de la app; muestra el ícono anterior). Ícono:
`docs/identidad-visual/icono-512.png` (Día) y `docs/identidad-visual/icono-512-noche.png` (Noche).
Animación: `docs/identidad-visual/icono-animado.gif` y `docs/identidad-visual/icono-animado-noche.gif`. Pantalla del Estudio en sus dos versiones:
`docs/identidad-visual/pantalla-estudio-dia.png` y `docs/identidad-visual/pantalla-estudio-noche.png`
(maquetas, no capturas; los dibujos de los paneles son de ejemplo).

## Pedido de Omar
- **Ícono:** una plumilla G de mangaka (corrección del mismo día: no una pluma de ave), de la que
  solo se ve la parte delantera, como si saliera en parte del cuadro, con tinta de efecto holograma
  animado como un GIF. Segunda corrección del mismo día: la plumilla y la tinta se veían planas;
  pidió **volumen y perspectiva**, un estilo más urbano, **como grafiti de un artista con
  trayectoria**, la forma de los íconos de apps actuales (**cuadrado de esquinas redondeadas**) con
  **borde dorado**, la plumilla **plateada con un patrón complejo grabado en el metal**, y que el
  holograma actúe como **reflejo de luces que están a la distancia**. Tercera corrección del mismo
  día: en vez del muro, que la plumilla dibuje sobre algo que parezca **páginas de un manga**, con
  **la esquina de la página a la vista**, y que esté dibujando **una firma genérica de estilo
  romántico**. Cuarta corrección del mismo día: que la esquina de la página ocupe gran parte del
  fondo, **vista desde el autor**; que en la página se vean **dibujos terminados de la última página
  del manga**; que la **firma** quede en **primerísimo primer plano**, con más estilo y **basada en el
  latido del corazón** de un electrocardiograma; que el **efecto holográfico** esté **sobre todo lo
  dibujado** en la página; y que los **reflejos** sean **un 70 % más marcados**. Quinta corrección
  del mismo día, con una foto de referencia (un cuaderno abierto visto de muy cerca y en ángulo
  bajo): **quitar el fondo oscuro con luces**, **mejorar la composición** de los dibujos y de la
  imagen completa, sobre **un block blanco** (las líneas de la foto eran solo referencia), y que el
  holograma tenga **varios focos de luz** cuyos degradados de color **se cruzan, chocan y se
  deshacen**, **sin exagerar**. Sexta corrección, 18-12-2026, «como diseñador gráfico experto»:
  **dibujos más elaborados y desenfocados**, para que la **firma** quede nítida en primer plano;
  la firma **más urbana, pero con estilo de firma de manga**, **tomando como referencia el pulso**;
  la hoja del block con **una perspectiva más angular**, y el fondo **desvaneciéndose en un fondo
  borroso, como en las fotos con lente macro**; y el fondo que se **funde a luz o a oscuridad según
  el modo Día o Noche**.
  Séptima corrección, 18-12-2026: Omar envió un **boceto hecho a mano** con la idea que quería y
  pidió analizarlo y aplicar en él los conceptos anteriores (ver «Ícono»). Octava corrección, el
  mismo día: le gustó, pero pidió la **línea de horizonte**, que el fondo sea **una ventana
  difuminada con aspecto realista**, **un tintero sobre el horizonte** que llame la atención, y
  **dibujos más elaborados e icónicos**: que el ícono llame la atención y explique lo que hace sin
  decirlo.
- **Jade oscuro y reflectante:** la mayoría de las herramientas y el contorno.
- **Dorado anaranjado, también con efecto prisma:** las partes importantes y lo que señala el
  asistente (Tantō).
- **Prisma con todo el abanico de colores:** las recompensas (proyecto terminado, méritos).
- Elegante y llamativo, sin caer en lo vulgar.
- **Interfaz con la paleta del ícono (17-12-2026, tras aprobar el ícono):** llevar la misma paleta a
  todo el diseño UX/UI, **en la misma proporción** en que aparece en el ícono.

## Proporción del ícono, llevada a la interfaz
Medida en el ícono final (512 px, por color de cada píxel):

| Familia | En el ícono | En la interfaz |
|---|---|---|
| Papel y plata (blancos y grises cálidos) | 81,6 % | fondo de mesa, paneles de papel, barras y rieles plateados |
| Dorado | 10,2 % | la línea dorada bajo la barra superior (el marco del ícono), el botón importante, la franja demo y Tantō |
| Tinta | 4,7 % | texto |
| Prisma | 2,1 % | solo recompensas y méritos |
| Jade | 1,4 % | herramienta activa, selección, contornos y foco |

Por eso la interfaz pasó de noche a **día**: es clara como el block del ícono. El jade y el dorado
que se usan como texto son sus tonos hondos, para que se lean sobre papel.

## Cómo se cumple sin exagerar
- Cada color tiene **un solo trabajo**, para que el dorado y el prisma sigan siendo especiales.
- El «reflejo» es una banda fina de luz (`--sheen-soft`, `--jade-sheen`, `--gold-sheen`), nunca un
  brillo difuso ni neón.
- El prisma se reserva para recompensas. Su único movimiento es un barrido lento al aparecer, una
  sola vez, y se apaga si el equipo pide menos movimiento (`prefers-reduced-motion`).
- La hoja de dibujo sigue blanca y la paleta del pincel no cambia: son colores del autor, no de la
  interfaz.
- El color de la barra del sistema y de la pantalla de carga de la app instalada también es claro.

## Variables (todas en `src/styles.css`)
| Variable | Color | Uso |
|---|---|---|
| `--bg` | `#e6e3dc` | fondo (la mesa clara) |
| `--surface-1` / `--surface-2` | `#f3f1ec` / `#fbfaf7` | paneles de papel / campos y botones |
| `--silver-sheen` | degradado plata | barra superior, barra de herramientas y rieles laterales |
| `--border` | `#bdb9b0` | bordes (plata cálida) |
| `--text` / `--text-muted` | `#1c1e1f` / `#56534d` | texto (tinta) / texto secundario |
| `--accent` | jade `#0f6e56` | herramientas, selección, contornos, foco |
| `--important` / `--important-fill` | dorado `#e39a3b` / brillo dorado | el botón que importa en cada pantalla |
| `--frame` | brillo dorado | la línea bajo la barra superior, como el marco del ícono |
| `--assistant` | dorado hondo `#8a4a12` | lo que señala Tantō |
| `--reward` | prisma | recompensas y méritos (clases `.pp-reward` y `.pp-reward-text`) |
| `--danger` | `#b3261e` | borrar y errores |
| `--layer0` / `--layer0-text` | `#2e86de` / `#1f5fa8` | Capa Cero y vínculos (ayuda de dibujo, fuera de la paleta) |

Contraste (WCAG) sobre la mesa, el papel y los campos: texto 13,1 a 16,0 · secundario 6,0 a 7,3 ·
jade como texto 4,8 a 5,9 · texto blanco sobre jade 6,2 · texto sobre dorado 6,7 a 13,7 · dorado de
Tantō 5,3 a 6,6 · peligro 5,1 a 6,3 · Capa Cero 5,0 a 6,2. Todos pasan AA.

## Dónde se ve
- El botón principal de cada pantalla o diálogo (por ejemplo, «Nuevo proyecto»): dorado.
- Franja del Modo Demo: dorada, con su propia variable, para que no parezca un error.
- Tantō: nombre, borde de cada observación, punto de la barra superior y el resaltado de lo que
  señala, en dorado.
- Herramienta activa, pestañas, capas elegidas y bordes de foco: jade, con un brillo fino arriba.
- Barra superior y barra de herramientas: plateadas, como la plumilla; bajo la barra superior va
  una línea dorada fina, como el marco del ícono, con el ícono junto al nombre.
- La página de dibujo es blanca sobre la mesa clara, con una sombra suave de luz de día.

## Versión Noche
Pedido de Omar (17-12-2026): una versión nocturna con la misma paleta. La mesa pasa a grafito, los
paneles a papel en sombra y la plata a plata oscura; la página de dibujo sigue blanca, porque es la
hoja real. El jade y el dorado se aclaran un poco para leerse sobre lo oscuro, y el prisma queda igual.

| Variable | Día | Noche |
|---|---|---|
| `--bg` | `#e6e3dc` | `#141516` |
| `--surface-1` / `--surface-2` | `#f3f1ec` / `#fbfaf7` | `#1c1e20` / `#25282a` |
| `--border` | `#bdb9b0` | `#3d4143` |
| `--text` / `--text-muted` | `#1c1e1f` / `#56534d` | `#ecebe6` / `#a8a59e` |
| `--accent` | jade `#0f6e56` | jade claro (`--jade-light`) |
| `--assistant` | `#8a4a12` | dorado claro (`--gold-light`) |
| `--danger` | `#b3261e` | `#f2877d` |
| `--layer0-text` | `#1f5fa8` | `#8cc4ff` |

Contraste (WCAG) de noche: texto 12,4 a 15,3 · secundario 6,0 a 7,4 · jade 6,0 a 7,4 · dorado de
Tantō 9,5 a 11,7 · peligro 6,0 a 7,4 · Capa Cero 8,1 a 10 · tinta sobre jade 7,7 y sobre dorado 8,0.
Todos pasan AA.

**Cómo se elige:** el botón de la barra superior (sol, luna o un círculo mitad lleno para Automática) pasa por
Automática, Día y Noche; lo mismo está en Configuración › Apariencia. Automática sigue al equipo
(modo oscuro del iPad o del PC) y cambia sola si el equipo cambia. La elección se guarda en el
equipo y se aplica antes de pintar la pantalla, para que no parpadee. La barra del sistema cambia
de color con el tema.

## Herramientas con símbolos
Pedido de Omar (17-12-2026): las herramientas se entienden mejor con un símbolo que con texto.
- Pincel, goma, Capa Cero, perspectiva, regla, muñecos, boceto, deshacer, rehacer, encuadrar y
  limpiar son ahora íconos (`src/ui/Glyph.tsx`, dibujados a mano en SVG, en el color del texto). Los
  pinceles predefinidos muestran el trazo que hacen; formas y simetría, su forma.
- **Etiqueta al pasar:** al dejar el puntero sobre un ícono aparece, tras un momento corto, una
  etiqueta de papel con borde dorado: el nombre en negrita y qué hace (por ejemplo, «Tinta (2) ·
  Para entintar: puntas finas y mucha respuesta a la presión»).
- **Reacciona si se pasa de nuevo:** si se vuelve a pasar por el mismo ícono dentro de 8 s, la
  etiqueta sale al tiro y el botón da un pulso suave en jade, para señalar su función. Con «menos
  movimiento» el pulso es un contorno quieto.
- **En el iPad (sin puntero):** mantener el dedo medio segundo sobre el ícono muestra la etiqueta sin
  activar la herramienta; al soltar se oculta sola. Con teclado, aparece al llegar con Tab.
- Los lectores de pantalla leen el nombre de cada ícono. La lógica (tiempos y posición) está en
  `src/core/ui/tooltip.ts`, con pruebas.

## Tantō en modo Tamagotchi (tarea 2.5)
Omar lo eligió el 17-12-2026, después de la versión Noche. Maquetas (no capturas):
`docs/identidad-visual/tanto-companero-dia.png` y `docs/identidad-visual/tanto-companero-noche.png`.

- **Cómo se ve:** la misma plumilla G plateada del ícono, de pie, con el cuello dorado como el marco
  del ícono. La cara son cejas y ojos de tinta sobre el metal; la ranura y el orificio quedan como
  están. Va al lado del nombre «Tantō», en el panel de Tantō, con una línea que dice cómo está.
- **Seis estados:** *pensando* (mientras Tantō revisa tu último cambio; mira hacia arriba con una ceja
  alzada y tres gotas de tinta que se encienden por turno al lado de la punta; agregado el 18-12-2026),
  *tranquilo* (sin observaciones; parpadea cada tanto), *atento* (hay algo que
  revisar; cejas arriba, se inclina y le aparece una gota de tinta en la punta), *bromeando* (una
  ceja arriba y un guiño, mientras se ve una broma), *conforme* (cuando resuelves una observación;
  ojos en arco y un brillo de prisma que cruza la plumilla una vez, como las recompensas) y *en
  silencio* (Modo Sigilo; ojos cerrados, inclinado y más tenue).
- **No finge cariño:** sin corazones, sonrojos ni lágrimas, y no tiene hambre ni pide atención.
  Reacciona a la obra, no a la persona.
- **Bromas:** solo con el modo Tamagotchi y el registro informal juntos, como dice la especificación.
  Siempre sobre la obra o la rutina del estudio (un tramo plano, un globo que no cabe, un personaje
  que desaparece, muchos deshacer seguidos), nunca sobre la vida del autor. Como mucho una cada 10
  minutos, ninguna en los primeros 2 minutos, nunca dos veces sobre lo mismo, y se van solas en
  9 s o al tocarlas. Mientras dibujas (un trazo en los últimos 20 s) espera a que pares. Con el Modo
  Sigilo no hay bromas. Los textos están en `src/i18n/es-CL.ts` (`copilot.companion.teases`).
- **Se activa:** en la pregunta 6 del cuestionario y en Configuración (la misma pregunta). Si está
  apagado, el panel de Tantō queda como antes.
- La lógica (estado de ánimo, cuándo puede bromear, rachas de deshacer) está en
  `src/core/copilot/companion.ts`, con pruebas. El Estudio solo avisa «trazo» o «deshacer» y la
  hora; nada del dibujo sale del Estudio.
- **Pendiente:** el cansancio todavía no se detecta (está en C); hoy el Modo Sigilo llega con 3
  descartes seguidos. Probar a mano las animaciones y el tamaño en el iPad.

## Ícono
- **Según el boceto de Omar (18-12-2026):** Omar dibujó a mano la idea que quería, y el ícono la
  sigue elemento por elemento, con lo que había pedido antes: dibujos elaborados y desenfocados,
  firma nítida en primer plano, firma urbana de manga hecha del pulso, hoja en ángulo que se pierde
  en el desenfoque de un lente macro y fondo que se funde a luz o a oscuridad.
- **Forma:** cuadrado de esquinas redondeadas con **doble borde dorado** (dos aros de metal con una
  ranura oscura entre ellos, brillo arriba a la izquierda), como en el boceto.
- **Encuadre:** el block sobre la mesa, visto desde el lado del autor, levantado y girado, así que
  la hoja cruza el cuadro en diagonal; abajo a la derecha se ve el canto de las hojas.
- **Horizonte y ventana:** la mesa termina en una **línea de horizonte** recta, donde se junta con
  la pared bajo un alféizar claro. Sobre ella hay **una ventana grande**, desenfocada como en una
  foto: en **Día**, cielo celeste, nubes, techos y árboles a lo lejos; en **Noche**, cielo azul
  oscuro, la luna y edificios con ventanas encendidas que se vuelven luces desenfocadas. Los
  marcos de la ventana se adivinan detrás del desenfoque.
- **Tintero:** sobre la mesa, junto a la ventana, un **tintero de vidrio** redondo casi lleno de
  tinta, con el cuello dorado y sin tapa, que se alza sobre el horizonte. Está menos desenfocado
  que el fondo, para que llame la atención.
- **Lapicero entero:** a diferencia de antes, se ve el portaplumilla completo, que entra desde la
  esquina superior derecha: cuerpo de laca jade con **«PERFECT PENCIL»** en letras doradas (el marco
  lo corta, como en el boceto), una virola de cromo con anillos de agarre y la plumilla G plateada,
  con guilloché grabado, ranura y orificio de respiración, que toca la página y proyecta sombra.
- **Desenfoque como con lente macro:** la cámara enfoca la firma; las viñetas del manga, arriba a la
  izquierda, y la pared se desenfocan en cuatro grados según la distancia.
- **Día y Noche:** en **Día** el fondo se funde **a luz** (un blanco cálido) con luces desenfocadas
  color pastel. En **Noche** la hoja está bajo una lámpara, el fondo se funde **a oscuridad** y las
  luces desenfocadas brillan en los colores del holograma; el cromo y la laca se oscurecen. Dentro
  de la app, el ícono de la pestaña, el de la barra superior y el de la bienvenida siguen el modo
  elegido. El ícono **instalado** (pantalla de inicio) queda en Día: el manifiesto de una app web no
  puede cambiar de ícono según el modo.
- **Última página de un manga, desenfocada pero legible:** viñetas entintadas e inventadas, sin
  copiar ningún manga, menos y más grandes para que se reconozcan aun fuera de foco: arriba, **un
  ojo de manga** en primer plano con brillos grandes y una lágrima; al medio, líneas de foco hacia
  un destello y **dos rostros de perfil a punto de tocarse**, con **un corazón** entre ellos y el
  sonido del latido **«ドキッ»**; abajo, la última viñeta: **la pareja de la mano** en silueta sobre
  una colina contra la luna. Los colores del holograma las tiñen menos, para que el blanco y negro
  se lea mejor.
- **Firma urbana de mangaka, hecha del pulso:** una firma inventada, que no corresponde al nombre de
  ninguna persona. Es el trazo de un **electrocardiograma** en zigzag, como en el boceto: una
  entrada rápida, una onda pequeña, **tres latidos** (picos altos y caídas hondas, cada uno más
  bajo), una onda suave y una línea fina que llega a la punta de la plumilla. Va hecha con pincel,
  gruesa al bajar y fina al subir, inclinada hacia adelante y con esquinas en ángulo, como un tag,
  en **negro con una sombra jade desplazada** que le da volumen. Lleva salpicaduras de tinta.
- **«FIN» y la flecha:** abajo al centro, como en el boceto, un cuadro de texto de manga con la
  palabra **«FIN»**; de él sale una línea de pulso que da un último latido y **sube en una flecha**
  hacia la derecha. Es lo nítido junto con la firma y la plumilla.
- **Holograma de varios focos, sin exagerar:** seis puntos de luz, cada uno con su propio degradado
  de prisma (rosa, ámbar, verde, azul y violeta, en distinto orden), se mueven despacio sobre lo
  dibujado. Donde se cruzan, sus colores se suman y chocan, y al separarse se deshacen. Tiñen la
  tinta de las viñetas (y se desenfocan con ellas); el papel queda claro, con apenas un resplandor.
  Los blancos de los dibujos (luna, ventanas, pétalos) quedan blancos.
- **Reflejos de color:** los mismos colores se reflejan como líneas finas sobre el cromo de la
  plumilla y como brillos sobre la tinta mojada de la firma.
- **Estático y animado:** las pantallas de inicio de iPad, Android y PC no animan los íconos, así
  que el ícono instalado es estático. La animación se ve dentro de la app, en la bienvenida y en la
  barra superior de la biblioteca (`public/icon-animated.svg` y `-night`, con CSS): los focos del holograma
  se mueven y se cruzan sobre los dibujos, los reflejos de la plumilla y la firma titilan con ellos,
  y un destello recorre el metal, en un ciclo de 4 s. Se detiene si el equipo pide menos movimiento. Dentro de un proyecto la barra usa el
  ícono quieto, para no distraer.
- **Variantes:** el ícono «maskable» de Android no lleva borde, porque Android recorta con su propia
  forma; la punta y la plumilla quedan dentro de la zona segura. El de Apple llena las esquinas de
  dorado, porque iOS redondea por su cuenta.

`npm run icons` escribe `public/icon.svg`, `public/favicon.svg` y `public/icon-animated.svg`, cada
uno también en versión Noche (`-night`), y `public/icon-maskable.svg`, y genera los PNG en Día (64,
192 y 512; «maskable» de 192 y 512; Apple de 180). Con `npm run icons -- --gif` también escribe los
dos GIF, Día y Noche (necesita ImageMagick). Para los PNG usa el
renderizador `@resvg/resvg-js` si está instalado; **no es dependencia del proyecto**: el script
dice cómo instalarlo sin guardarlo. Los PNG ya van en el repositorio.

## Pendiente
- No hay pantalla de logros todavía; las clases de recompensa quedan listas para cuando exista.
- Los colores de las ayudas sobre la hoja (selección, recorte, regla, muñecos) no cambiaron.
- Probar a mano en el iPad y en PC: las versiones Día y Noche en todas las pantallas (aquí no se pudo
  abrir un navegador, así que solo hay maquetas), el ícono instalado, los botones dorados, Tantō,
  la franja demo, la animación del ícono, las etiquetas de las herramientas y el toque largo.
- Los símbolos son una primera versión; si alguno no se entiende, se cambia en `src/ui/Glyph.tsx`.
- Los SVG del ícono pesan unos 220 KB cada uno por el detalle de la escena; si la barra superior
  se siente lenta en el iPad, se puede cambiar por el PNG.
