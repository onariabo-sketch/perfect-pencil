# Estado del proyecto

Última actualización: 18-12-2026. El ícono nuevo del 18-12-2026, hecho según el boceto a mano de Omar (lapicero entero, firma urbana de pulso, «FIN» y flecha, horizonte con ventana y tintero, Día y Noche), se unió a `main` el 18-12-2026 con el PR 10, a pedido de Omar. Los PR 1 a 9 se unieron a `main` el 17-12-2026. Verificado en `main`: `npm run build` correcto y **390 pruebas pasan, 1 omitida** (46 archivos). Nada se ha probado a mano todavía. En `main` desde el 18-12-2026 (PR 11, a pedido de Omar): la revisión de UX (`docs/revision-ux.md`), con Tantō que dice qué revisó y «Deshacer» en los avisos de generación; quedan 5 propuestas para decidir. Verificado en `main` tras el PR 11: **395 pruebas pasan, 1 omitida** (47 archivos). Lista de tareas: `docs/tareas.md`.

## Pantalla 1 — Bóveda de Transmutación: construida
- **Biblioteca:**
  - proyectos locales (crear, abrir, renombrar, borrar) con disciplina: Manga, Webtoon, Cómic, Manhua o Storyboard;
  - dos proyectos de ejemplo y «Escena de prueba».
- **Ingesta:**
  - pegar texto o importar `.txt` (UTF-8, Windows-1252, UTF-16);
  - bloques `[NOTA]` que no se convierten en escenas ni planos.
- **Motor Cinematográfico (Storyboard):**
  - parser de guion, planos con tipo, cámara y duración;
  - nodos de plano en silencio e inserto;
  - dividir, juntar, reordenar y deshacer (50 pasos).
- **Motor de Curva Dramática (Manga, Webtoon, Cómic, Manhua):**
  - escenas con tensión de 0 a 10;
  - 5 plantillas con beats.
- **Tantō:**
  - 4 reglas deterministas (tensión plana, beats faltantes, diálogo que no cabe, personaje ausente);
  - 3 registros;
  - Modo Sigilo tras 3 descartes (el panel explica por qué calla);
  - voz revisada (tarea 2.1): cada mensaje da el dato, la consecuencia y la acción; los 3 registros dicen lo mismo con distinto tono; sin elogios, afecto ni temas personales (pruebas en `voice.test.ts`).
- **Onboarding obligatorio:** 6 preguntas, perfil editable y Configuración.
- **Idioma y jerga:**
  - preferencia general (pregunta del onboarding y Configuración);
  - cada proyecto puede seguir la preferencia general o fijar su propio idioma (selector «Idioma de este proyecto» en la Bóveda);
  - por ahora solo existe español de Chile; agregar otro es sumar un archivo de textos en `src/i18n/`;
  - el dato viaja en el respaldo (sigue en v3); un idioma desconocido se ignora.
- **Respaldo:**
  - exportar e importar `.json` (formato v3; lee también v1 y v2);
  - pedido de almacenamiento persistente;
  - recordatorio cada 7 días.
- **Modo Demo (tarea 1.6):**
  - botón «Probar Modo Demo» en la Biblioteca; se abre un espacio aparte con los 3 proyectos de ejemplo;
  - franja amarilla visible en todas las pantallas, con «Reiniciar demo» (pide confirmación y vuelve a los ejemplos originales) y «Salir del Modo Demo»;
  - usa una segunda base de datos con las mismas tablas (sin cambiar el esquema); reiniciar solo puede borrar esa base;
  - dentro de la demo no aparece el recordatorio de respaldo, y exportar ahí no cuenta como respaldo de los proyectos reales;
  - la configuración (perfil, registro de Tantō, modo PC o tablet) se comparte entre los dos espacios.

## Pantalla 2 — Estudio de Escena: etapas 2A, 2B y 2C
- **2A, lienzo y trazo:**
  - página con trazos vectoriales con presión (A4 hasta la tarea 1.3; ahora según la plantilla);
  - pincel y borrador;
  - deshacer y rehacer (200 pasos, con gestos de 2 y 3 dedos);
  - zoom y desplazamiento;
  - rechazo de palma;
  - barra flotante en modo tablet;
  - autoguardado.
  - Latencia medida: mediana 9,1 ms.
- **2B, Capa Cero:**
  - trazos convertidos en viñetas (rectas y arcos), con calle editable;
  - orden de lectura según la disciplina;
  - tiradores para mover cortes;
  - máscara de recorte por viñeta;
  - viñeta vinculada a una escena de la curva.
- **2C, capas de dibujo:**
  - hasta 15 capas (eran 8 hasta el 18-12-2026): crear, borrar con confirmación, renombrar, reordenar, ocultar, bloquear y opacidad;
  - el pincel y el borrador actúan solo en la capa activa; una capa bloqueada u oculta no se dibuja y avisa;
  - todo se deshace; la Capa Cero sigue encima y aparte;
  - panel al costado en PC, cajón en modo Tablet sola;
  - los dibujos y respaldos antiguos se abren como «Capa 1».
  - Latencia medida con 4 capas: mediana 8,7 ms (igual que en 2A).
- **«Dibujar esta escena» (tarea 1.2):**
  - cada escena y cada plano de la Bóveda tiene botón, miniatura y estado (sin empezar, boceto, entintado);
  - el Estudio se abre en una hoja propia de esa escena o plano, con su contexto arriba (tensión y resumen, o tipo de plano, cámara, duración y diálogo) y el botón para volver;
  - «Entintado» lo marca el usuario; la miniatura se dibuja desde los trazos;
  - las hojas viven en el registro del dibujo del proyecto (sin cambiar las tablas) y viajan en el respaldo v3.
- **Plantillas de página (tarea 1.3):**
  - B4 y A5 (manga), A4, tira vertical (webtoon) y 16:9 (storyboard);
  - por defecto: Manga B4; Webtoon y Manhua, tira vertical; Cómic A4; Storyboard 16:9 (también las hojas de cada plano);
  - se elige por página en «Formato de página» (panel de Capas, en PC y tablet), solo mientras la página está en blanco; se puede deshacer;
  - la tira se abre mostrando su comienzo y en la Bóveda se ve solo su parte de arriba;
  - los dibujos A4 que ya existían se abren igual; sin cambiar las tablas ni el respaldo (sigue en v3).
- **Herramientas de dibujo (tareas 1.7 a 1.13, en `main` desde el 17-12-2026; falta la prueba a mano):**
  - 1.7: pinceles Redondo, Tinta, Lápiz, Marcador y Aerógrafo; estabilizador; modos de fusión por capa;
  - 1.8: línea, rectángulo y elipse (Mayús para 45°, cuadrado o círculo); simetría en el eje vertical de la página;
  - 1.8: seleccionar con lazo, mover, escalar sin pérdida (los trazos son vectores), girar (Mayús en pasos de 15°), voltear, duplicar y borrar;
  - 1.8: deformar (empujar trazos, como licuar), con el alcance según el grosor;
  - 1.8: cuentagotas (botón o Alt + clic);
  - 1.8: color por capa (tono, saturación y brillo) y capas de recorte («Recortar a la capa de abajo»);
  - 1.9: asistente de perspectiva: botón «Perspectiva» que crea la capa «Perspectiva» al fondo; se trazan rectas guía, «Detectar perspectiva» reconoce 1, 2 o 3 puntos de fuga y dibuja la cuadrícula con el horizonte; la herramienta Línea sigue la perspectiva. Desde el 18-12-2026 (PR «editor-feedback-1», sin unir): bastan dos rectas por punto de fuga y pueden llegar hasta el punto (el detector prueba lecturas de 1, 2 y 3 puntos y elige la que mejor explica las líneas); con viñetas, las guías trazadas dentro de una viñeta le dan a esa viñeta su propio punto de fuga y su propia cuadrícula, y las viñetas sin guías siguen la de la página;
  - 1.10: selector de color con tres modelos a elegir: muestras numeradas (24 colores: grises, cálidos, fríos y tonos de piel), rueda cromática y espectro abierto (de blanco a color a negro); brillo, opacidad, código del color y colores recientes. La opacidad se guarda en cada trazo nuevo;
  - 1.11: reglas de dibujo: botón «Regla» con regla Recta (botones Horizontal, Diagonal, Vertical y Diagonal inversa, y giro libre que se ajusta a pasos de 15°), Círculo y Óvalo. Un trazo de pincel o goma que empieza cerca de la regla la sigue (también al lado de ella, en paralelo). Se mueve, gira y agranda con sus puntos, o con un dedo (moverla) y dos dedos (girarla y agrandarla) cuando se dibuja con lápiz. La regla no se guarda en el dibujo;
  - 1.12: muñecos 3D de referencia: botón «Muñecos» que crea la capa «Muñecos» cerca del fondo (semitransparente) sin cambiar la capa en que se dibuja. Biblioteca de 7 cuerpos (Atlético, Delgado, Robusto, Deportista, Adolescente, Niño o niña, Persona mayor). Cada muñeco cambia de altura (60 a 220 cm), peso (limitado por la altura, con su IMC), tipo de cuerpo o somatotipo (ectomorfo, mesomorfo, endomorfo), complexión ósea (fina, media, ancha) y silueta (pareja, hombros anchos, caderas anchas). Los niños tienen la cabeza más grande en proporción. Se posa arrastrando 10 puntos (cabeza, pecho, codos, manos, rodillas, pies); trae 7 poses (de pie, caminando, corriendo, sentado, brazos arriba, acción, pensando) y pose en espejo; se gira, inclina y agranda con controles o, en tablet, con dos dedos. Hasta 12 muñecos por página; duplicar y borrar. Se guardan en un campo opcional `figures` de la capa;
  - 1.13: boceto a muñeco: en «Muñecos», «Guardar en favoritos» guarda el cuerpo del muñeco elegido (hasta 10; con el 11.º sale el menos usado y su color se reutiliza). Cada favorito tiene uno de 10 colores bien distintos. El botón «Boceto a muñeco» solo se abre del todo cuando la capa «Perspectiva» ya tiene su cuadrícula detectada; antes explica cómo hacerlo. Al tocar un favorito se crea o activa la capa «Boceto de personajes» (encima de «Muñecos») y el pincel toma su color. «Ajustar muñecos al boceto» busca en esa capa los trazos de cada color, separa los bocetos por cercanía y por viñeta, y para cada uno pone el muñeco del favorito con su cuerpo, ajustando posición, tamaño, giro y las 17 articulaciones a los trazos; la inclinación sale del horizonte (bajo el horizonte se ve desde arriba). Un nuevo ajuste reemplaza los muñecos ajustados antes y deja los puestos a mano. Se deshace en un paso. En tablet, dejar dos dedos quietos sobre el lienzo un momento (entre 0,7 y 2,5 s) hace lo mismo que el botón. En «Muñecos», «Frente ↔ espalda» da vuelta el muñeco elegido sin mover su silueta. Los favoritos se guardan en el equipo (no en el respaldo);
  - 1.14 (18-12-2026, PR «editor-feedback-1», sin unir): diálogos y texto: botón «Diálogos» que crea la capa «Diálogos» arriba de todo. Seis tipos: diálogo, pensamiento (nube con burbujas), grito (con picos), susurro (línea punteada), narración (recuadro) y texto suelto. Se pone tocando la página con lápiz o mouse, o con «Nuevo globo»; el texto se escribe en el panel y el globo crece para que quepa; se mueve arrastrándolo, se ensancha con el cuadrado y la colita apunta a quien habla con el círculo. Tamaño de letra y colita se cambian en el panel. Hasta 80 globos por página, en un campo opcional `texts` de la capa. Letra del sistema con aire de rotulado (Chalkboard SE en iPad, Comic Sans en Windows), sin fuentes agregadas;
  - 1.15 (18-12-2026, PR «canvas-recorder», sin unir): grabador del lienzo: botón «Grabar» con dos modos. «Tiempo real» filma la página a velocidad normal, con cada trazo mientras se dibuja; «Acelerado (timelapse)» guarda cada cambio del dibujo y al detener arma un video de 15 s, 30 s o 1 min (cada cambio dura a lo más 4 cuadros y el final queda 2 s). Se graba solo la página, en blanco y a 1440 px por el lado largo, sin zoom ni menús. Video MP4 donde el navegador lo permite (Safari del iPad, Chrome reciente) y WebM si no. Al terminar se ve el video y se puede «Guardar o compartir» (en el iPad, a Fotos o Archivos), descargar o descartar. La grabación sigue con el panel cerrado (un aviso «Grabando» arriba a la derecha). No se guarda con el proyecto;
  - atajos: B pincel, E borrador, 1–5 pinceles, L línea, R rectángulo, O elipse, S seleccionar, W deformar, I cuentagotas;
  - todo se deshace; los campos nuevos son opcionales, así que los dibujos y respaldos v3 anteriores se abren igual.

## Dirección de arte (tarea 3.1): en `main` desde el 17-12-2026
- 17-12-2026: Omar eligió su propia dirección, y luego pidió la paleta del ícono en toda la interfaz en su misma proporción, así que la interfaz pasó a clara (papel y plata, línea dorada bajo la barra superior): jade para herramientas y contornos, dorado anaranjado para lo importante y lo que señala Tantō, prisma solo para recompensas, e ícono de plumilla G plateada y grabada que firma, con un latido de corazón, la última página de un manga en la esquina de un block blanco, de día y con desenfoque como la foto de referencia de Omar, con un holograma de varios focos que se cruzan sobre lo dibujado, en cuadrado redondeado con borde dorado; los focos se mueven dentro de la app. Luego pidió una versión Noche y herramientas con símbolos: hay tema Día, Noche o Automático (botón en la barra superior y en Configuración), y las herramientas son íconos con una etiqueta al pasar el puntero (o con toque largo en el iPad) que reacciona con un pulso si se pasa de nuevo. Detalle en `docs/identidad-visual.md`. Falta su prueba a mano.
- 17-12-2026: Tantō en modo Tamagotchi (tarea 2.5, en `main` desde el 17-12-2026): la plumilla del ícono con cara, en el panel de Tantō, con 5 estados (tranquilo, atento, bromeando, conforme, en silencio); bromea solo con el registro informal, sobre la obra, y se calla con el Modo Sigilo o mientras dibujas. Se activa en el cuestionario o en Configuración.
- Antes (historial):
- 3 estilos en `docs/estilo-propuesta.md`: Tinta y Papel (claro), Mesa de Luz (oscuro técnico) y Tramado Pop (oscuro expresivo). Cada uno trae su paleta con el contraste medido, tipografías del sistema y un boceto del avatar de Tantō;
- capturas reales de la Biblioteca, la Bóveda y el Estudio en `docs/estilo-capturas/`;
- Omar eligió su propia dirección y el Tamagotchi se hizo con ese estilo; ambos están en `main`.

## Pantalla 3 — Mesa Editorial y Exportación: no construida

## Pendiente principal (detalle en `docs/tareas.md`)
- **Estudio:**
  - rotación del lienzo.
- **Tantō e idioma:**
  - que la interfaz y Tantō cambien de idioma según el proyecto (hoy hay uno solo, así que todavía no se nota);
  - IA pequeña;
  - Tamagotchi como forma de Tantō.
- **Onboarding:** reformulado (propuesta aprobada el 11-12-2026; falta programarla, tarea 2.2).
- **Demo y postulación:**
  - dirección de arte;
  - guion del video;
  - one-pager: borrador listo (`docs/one-pager.md`, tarea 4.2); faltan los datos marcados [POR CONFIRMAR].

## Riesgos conocidos
- **No se ha probado en una tablet física:** lápiz, tacto, instalación como app y el cajón de capas.
- **Pinceles nuevos sin probar a mano:** las pruebas automáticas pasan, pero el aspecto de Tinta, Lápiz, Marcador y Aerógrafo, y la latencia, hay que verlos en el navegador y en tablet.
- **Herramientas 1.8 sin probar a mano:** selección, deformar, formas, cuentagotas, color por capa y recorte pasan las pruebas automáticas, pero hay que usarlos en el navegador y en tablet.
- **Color por capa en Safari antiguo:** el ajuste se guarda pero no se ve en navegadores sin `filter` en el lienzo (Safari anterior a la versión 18); el panel lo avisa.
- **Recorte y velocidad:** al dibujar en una capa que forma parte de un grupo de recorte, la página se repinta entera en cada movimiento; puede notarse más lento con muchos trazos.
- **Asistente de perspectiva sin probar a mano:** la detección se probó con dibujos de prueba de 1, 2 y 3 puntos; con líneas trazadas a mano muy torcidas puede elegir otro tipo. Se corrige trazando más guías o borrando la que sobra y detectando de nuevo.
- **La cuadrícula es parte del dibujo:** vive en la capa «Perspectiva»; al exportar hay que ocultar esa capa (la exportación aún no existe).
- **Selector de color sin probar a mano:** las cuentas de color y la opacidad pasan las pruebas automáticas, pero hay que ver en el navegador y en tablet que la rueda y el espectro responden al arrastre, que el panel cabe en pantalla junto a la barra y la barrita flotante, y que los trazos semitransparentes se ven parejos.
- **Reglas sin probar a mano:** la geometría pasa las pruebas automáticas, pero hay que probar en tablet con lápiz que un dedo mueve la regla sin dibujar, que dos dedos la giran y agrandan, y que el trazo se pega bien a la regla; y en computador, que los puntos se agarran bien con el mouse.
- **Muñecos 3D sin probar a mano:** el cuerpo, las poses y los gestos pasan las pruebas automáticas, y se revisó una imagen de todos los cuerpos y poses; falta probar en tablet que los puntos se agarran bien con el dedo y el lápiz, que dos dedos giran y agrandan el muñeco, y que el panel cabe en pantalla.
- **Muñecos y estilo:** se dibujan con elipses sombreadas (código propio, sin three.js), como un maniquí de madera. Un render 3D con luces reales necesitaría agregar three.js (MIT), que requiere permiso.
- **Muñecos al exportar:** viven en la capa «Muñecos»; al exportar hay que ocultar esa capa (la exportación aún no existe). Un dibujo con muñecos abierto en una versión sin la tarea 1.12 no los muestra, pero el dato se conserva.
- **Boceto a muñeco, lo que hace bien y lo que no:** calza bien con bocetos de palitos (una línea por brazo, pierna y columna, y un círculo para la cabeza), con bocetos de contorno o sombreados (lo detecta solo y compara con la silueta del muñeco en vez del esqueleto), con brazos en escorzo, con trazos borrados con la goma (se ignoran) y con piezas sueltas de un mismo personaje (se juntan). Personajes cercanos del mismo color se separan si sus trazos no se tocan; si se tocan de verdad se toman como uno (se evita usando favoritos distintos). No distingue frente de espalda ni izquierda de derecha (elige de frente; «Frente ↔ espalda» lo corrige en un toque). Cada ajuste tarda unos 0,2 a 0,4 s por personaje en el computador de pruebas. Las mediciones usan bocetos de prueba generados por el código, no bocetos hechos a mano.
- **Boceto a muñeco sin probar a mano:** las pruebas automáticas y una imagen con bocetos temblorosos dan buenos ajustes; falta probarlo en tablet con bocetos reales, ver que el panel cabe en pantalla y que el tiempo de ajuste se siente bien.
- **Favoritos fuera del respaldo:** los 10 muñecos favoritos se guardan en el navegador del equipo, no en el respaldo v3 (para no cambiar su formato). Si se borra el navegador o se cambia de equipo, hay que volver a guardarlos.
- **Regla y dedo sin lápiz:** si nunca se ha usado lápiz, el dedo dibuja, así que la regla solo se mueve desde sus puntos (no tocando el borde).
- **Opacidad en versiones anteriores de la app:** un dibujo con trazos semitransparentes abierto en una versión sin la tarea 1.10 se ve con esos trazos opacos (el dato se conserva).
- **Trazos dentro de viñetas:** un trazo movido fuera de su viñeta de Capa Cero queda recortado por ella.
- **Fusión en capas de arriba:** cada capa con un modo distinto de Normal por encima de la activa suma una imagen extra del tamaño de la pantalla.
- **Memoria de las capas:** la página usa tres imágenes extra del tamaño de la pantalla (unos 50 MB en una tablet de alta resolución). Hay que confirmarlo en una tablet real.
- **Deshacer de la Bóveda en memoria:** el historial se pierde al recargar.
- **Modo Sigilo limitado:** solo reacciona a descartes; no detecta fatiga.
- **Tantō y personajes:** solo reconoce a los personajes que hablan.
- **Parser heurístico:** los formatos de guion muy raros pueden cortar mal las escenas. Todo se puede editar.
- **Carga inicial:** el archivo principal pesa unos 527 KB.
- **Hojas por escena en un solo registro:** con muchas escenas muy dibujadas, el guardado automático se hará más lento; pasarán a su propia tabla cuando se apruebe el esquema único de Dexie.
- **Modo doble pantalla:** no construido (PC + tableta con pantalla).
- **Equipo:** sin cofundador técnico.
