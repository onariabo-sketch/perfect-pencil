# Propuesta de dirección de arte (tarea 3.1)

Fecha: 11-12-2026. Estado: **propuesta lista; espera la elección de Omar.** Todavía no se aplicó
ningún estilo a la app.

Omar elige **uno** de los tres estilos (o pide mezclar partes). Con esa elección se decide también
cómo se ve el Tamagotchi, la forma visual de Tantō (tarea 2.5), según `docs/decisiones.md`.

## Cómo se hicieron las capturas
- Son capturas reales de la app, en PC a 1280 × 800 px y en el Modo Demo, con el proyecto de
  ejemplo «La isla sin faro» (Manga).
- Cada estilo se puso encima de la app solo mientras se tomaba la foto. No se cambió ningún
  archivo de la app.
- Las fotos están en `docs/estilo-capturas/`: `<estilo>-1-biblioteca.png`, `<estilo>-2-boveda.png`
  y `<estilo>-3-estudio.png`. También están las del estilo actual (`actual-…`), para comparar.
- La hoja del Estudio sale en blanco porque la hoja de ejemplo todavía no tiene trazos.
- El avatar de Tantō de cada estilo está en `tanto-1-tinta.svg`, `tanto-2-mesa.svg` y
  `tanto-3-pop.svg`, y los tres juntos en `tanto-avatares.png`. Son bocetos de la interfaz para
  elegir una dirección, no el diseño final.

## Reglas que cumplen los tres
- **Sin descargas:** solo usan tipografías que ya vienen con Windows. Si una no está (en una
  tablet Android, por ejemplo), se usa la del sistema. No se agregan CDN ni dependencias nuevas.
- **Contraste:** todos los textos pasan el nivel AA de legibilidad (4,5 a 1 o más), medido con
  la fórmula de las pautas de accesibilidad web (WCAG). Están en la tabla de cada estilo.
- **La hoja de dibujo sigue blanca** en los tres estilos: la interfaz no puede cambiar cómo ve el
  autor su propio trazo.
- **Un solo sistema de estilos:** cada estilo cambia las mismas 9 variables de color de
  `src/styles.css` (más 2 de tipografía que se agregarían). Cambiar de estilo después es
  editar un solo archivo.

---

## 1. Tinta y Papel (claro)
**Intención:** la mesa de un mangaka tradicional: papel crema, tinta negra y el rojo de un sello
*hanko*. Es tranquila, seria y artesanal. Se diferencia de casi todas las apps de dibujo, que son
oscuras, y en el video se ve «de autor».

| Variable | Color | Uso |
|---|---|---|
| `--bg` | `#f3eee4` | fondo (papel crema) |
| `--surface-1` | `#fbf8f1` | tarjetas y paneles |
| `--surface-2` | `#e9e2d3` | campos y botones |
| `--border` | `#d3c8b4` | bordes |
| `--text` | `#1d1b18` | texto (tinta) |
| `--text-muted` | `#5f584c` | texto secundario |
| `--accent` | `#b8321f` | acento (bermellón de sello) |
| `--accent-ink` | `#ffffff` | texto sobre el acento |
| `--danger` | `#8c1c13` | borrar y errores |

Contraste: texto 14,9 · texto secundario 6,6 · botón de acento 6,0 · peligro 8,6.

**Tipografías:** títulos en serif japonesa *Yu Mincho* (si falta, *Georgia*); el resto, en
*Segoe UI* o la del sistema.

**Tantō / Tamagotchi:** un sello *hanko* rojo con cara hecha a pincel: cejas y ojos de un solo
trazo, más una gota de tinta. Expresiones: las cejas suben (atento), se juntan (alerta) o el sello
se queda «estampado» y quieto (Modo Sigilo). Es sobrio, nada infantil.

**Ojo:** el acento y el color de peligro son los dos rojos. El de peligro es más oscuro, pero se
distinguen menos que en los otros estilos. La franja del Modo Demo quedaría roja y puede parecer
una alarma; al aplicar el estilo, la franja tendría su propio color (tinta negra).

Capturas: `tinta-1-biblioteca.png`, `tinta-2-boveda.png`, `tinta-3-estudio.png`.

## 2. Mesa de Luz (oscuro técnico)
**Intención:** la mesa de luz o caja de dibujo del animador: grafito oscuro con un cian que brilla
como la luz bajo el papel. Es precisa y profesional, y cansa poco la vista en sesiones largas.
Es la evolución más cercana al estilo actual, así que tiene el menor riesgo.

| Variable | Color | Uso |
|---|---|---|
| `--bg` | `#0f1215` | fondo (grafito) |
| `--surface-1` | `#171b20` | tarjetas y paneles |
| `--surface-2` | `#222830` | campos y botones |
| `--border` | `#2c333c` | bordes |
| `--text` | `#e6ebf0` | texto |
| `--text-muted` | `#96a1ad` | texto secundario |
| `--accent` | `#4fd1e8` | acento (cian de mesa de luz) |
| `--accent-ink` | `#071014` | texto sobre el acento |
| `--danger` | `#ff7a7a` | borrar y errores |

Contraste: texto 15,7 · texto secundario 6,6 · botón de acento 10,6 · peligro 6,9.

**Tipografías:** títulos en *Bahnschrift*, que viene con Windows y tiene un aire técnico de plano,
con un poco más de espacio entre letras; el resto, en *Segoe UI Variable* o la del sistema.

**Tantō / Tamagotchi:** un visor redondeado de línea fina cian, con dos puntos de ojos y una
antena con punta de lápiz, sobre una grilla con marcas de registro. Expresiones: los ojos cambian
de forma (punto, línea o arco) y la antena se enciende o se apaga; en Modo Sigilo, el visor
se atenúa.

**Ojo:** es el que menos cambia frente a lo actual y el que menos sorprende en el video.

Capturas: `mesa-1-biblioteca.png`, `mesa-2-boveda.png`, `mesa-3-estudio.png`.

## 3. Tramado Pop (oscuro expresivo)
**Intención:** la energía del cómic y el webtoon: fondo tinta violeta con trama de puntos (la
*screentone* del manga), un rosado intenso y títulos gruesos. Es joven y llamativo, y le habla
directo al público de webtoon y manhua.

| Variable | Color | Uso |
|---|---|---|
| `--bg` | `#1b1424` | fondo (tinta violeta, con trama de puntos muy suave) |
| `--surface-1` | `#251c31` | tarjetas y paneles |
| `--surface-2` | `#32273f` | campos y botones |
| `--border` | `#45375c` | bordes |
| `--text` | `#f7f0ff` | texto |
| `--text-muted` | `#bfb1d1` | texto secundario |
| `--accent` | `#ff5c93` | acento (rosado) |
| `--accent-ink` | `#1b1424` | texto sobre el acento |
| `--danger` | `#ffb020` | borrar y errores (ámbar) |

Contraste: texto 16,1 · texto secundario 8,1 · botón de acento 6,1 · peligro 8,9.

**Tipografías:** títulos en *Arial Black* (si falta, *Segoe UI Black*); el resto, en *Segoe UI* o la
del sistema.

**Tantō / Tamagotchi:** un globo de diálogo rosado con borde grueso, ojos grandes con brillo,
sombra de trama y líneas de acción. Expresiones: los ojos y la boca cambian, y las líneas de
acción aparecen cuando hay una alerta; en Modo Sigilo, el globo se cierra. Hay que cuidar que no
se vea infantil (decisión A: Tantō no adula ni finge cariño).

**Ojo:** es el más llamativo. Lo que llama la atención en el video también puede distraer
cuando uno dibuja por horas.

Capturas: `pop-1-biblioteca.png`, `pop-2-boveda.png`, `pop-3-estudio.png`.

---

## Mi recomendación
**1. Tinta y Papel**, por tres razones:
- en el video para Corfo se distingue de inmediato de las apps de dibujo oscuras;
- conecta con la tradición del manga sin copiar a nadie;
- la hoja blanca del Estudio se integra con el resto en vez de «encenderse» sobre un fondo negro.

Si Omar prefiere no arriesgar, la **2. Mesa de Luz** es la opción segura. Más adelante se puede
ofrecer un modo claro y uno oscuro, pero eso no entra en la demo.

## Qué pasa después de que Omar elija (no se hace ahora)
1. Se cambian las 9 variables de `src/styles.css` y se agregan 2 de tipografía (títulos y texto).
2. Los pocos colores escritos a mano pasan a variables:
   - el azul de la Capa Cero y de los vínculos (`#2e86de`, en `Studio.module.css`,
     `Thumbnail.module.css`, `render.ts` y `DrawingCanvas.tsx`);
   - las sombras negras de los paneles;
   - el amarillo de respaldo en `ProjectView.tsx`.
3. La franja del Modo Demo usa una variable propia, para que no se confunda con un error.
4. La paleta de colores del pincel (`src/core/studio/types.ts`) **no cambia**: son colores para
   dibujar, no de la interfaz.
5. Con el avatar elegido se hace la tarea 2.5 (Tamagotchi), apagado por defecto, como ya está
   decidido.
