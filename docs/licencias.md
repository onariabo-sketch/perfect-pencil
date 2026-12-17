# Librerías de terceros y sus licencias

Regla del proyecto: solo licencias que permiten uso comercial sin obligar a abrir el código de la app (MIT, Apache 2.0, BSD, ISC o similares). Nada GPL ni AGPL dentro de la app.

## Usadas en la app

| Librería | Versión | Licencia | Para qué | Fuente |
|---|---|---|---|---|
| perfect-freehand | 1.2.3 (fija) | MIT | Contorno de ancho variable de los pinceles Tinta, Lápiz y Marcador | https://github.com/steveruizok/perfect-freehand |

La versión queda fija porque el aspecto de los trazos guardados depende del cálculo de la librería: si cambia, un dibujo viejo podría verse un poco distinto. Antes de actualizarla hay que comparar dibujos guardados.

Las dependencias que ya estaban (React, Dexie, @dnd-kit, Vite, Vitest y otras) son MIT o Apache 2.0.

Las reglas de dibujo de la tarea 1.11 (recta, círculo y óvalo, con sus gestos) también son código propio, sin librerías.

Los muñecos 3D de la tarea 1.12 (cuerpo, proporciones, poses, dibujo y gestos) también son código y diseño propios, sin librerías ni modelos de terceros. Si más adelante se quiere un render 3D con luces reales, la opción revisada es three.js (licencia MIT, uso comercial permitido), pero agregarla requiere permiso.

«Boceto a muñeco» (tarea 1.13: favoritos por color, búsqueda de bocetos y ajuste de la pose) también es código propio, sin librerías, modelos ni datos de terceros.

El selector de color de la tarea 1.10 (muestras, rueda, espectro, brillo y opacidad) también es código propio, sin librerías; los degradados de la rueda y el espectro son CSS del navegador. La paleta numerada son colores elegidos por nosotros.

El asistente de perspectiva de la tarea 1.9 (detección de puntos de fuga, cuadrícula y ajuste de la línea) también es código propio, hecho con geometría básica, sin librerías.

Las herramientas de la tarea 1.8 (formas, simetría, selección y transformación, deformar, cuentagotas, color por capa y recorte) son código propio y no suman librerías. El color por capa usa el filtro del lienzo del navegador (`filter`), y el recorte, la composición estándar del lienzo.

## Revisadas y no usadas por ahora

| Proyecto | Licencia | Por qué no ahora |
|---|---|---|
| lazy-brush | MIT | Hace lo mismo que nuestro estabilizador; el propio son unas 40 líneas y no suma una dependencia |
| PixiJS | MIT | Dibujo con GPU; serviría si el lienzo se vuelve lento con muchos trazos, pero obliga a rehacer el lienzo |
| libmypaint | ISC | Motor de pinceles con textura muy completo, en C; habría que compilarlo para la web. Sus paquetes de pinceles tienen licencias aparte |
| ag-psd | MIT | Exportar a Photoshop (.psd) con capas; para la tarea de exportación. No genera la imagen de vista previa del archivo |

## Solo como referencia, no se integran

Krita (GPL v3), la app MyPaint (GPL) y GIMP (GPL v3): se pueden usar para ver cómo resuelven un problema, pero no se copia su código ni sus pinceles, porque la GPL obligaría a publicar el código de Perfect Pencil.

## Nombres y diseño

Los nombres de los pinceles (Redondo, Tinta, Lápiz, Marcador, Aerógrafo) y sus ajustes son propios. No se usan nombres de funciones de otras apps (por ejemplo, los de Procreate o Clip Studio Paint).
