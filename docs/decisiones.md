# Decisiones

(A) decisión firme: no se cambia · (B) propuesta aceptada por Omar o por Pepe: se construye · (C) sin confirmar: no se construye.
"Instrucción de trabajo" = regla sobre cómo trabaja Claude, no sobre el producto.
"Reemplazada", "Resuelta" o "Cumplida" = ya no vale; la fila queda como historial.
"Sin decidir" = tema abierto; no se construye nada hasta decidirlo.
Revisión completa con Pepe el 11-12-2026: ya no queda ninguna fila en "¿?". Los cambios de esa revisión dicen "(rev. 11-12-2026)".

## Producto
| Decisión | Etiqueta |
|---|---|
| Autoría 100 % humana; la IA no dibuja ni genera arte | A (regla no negociable) |
| Sin servidor ni servicios de pago en esta fase. Solo se permite una IA pequeña que funcione dentro del equipo, y solo para Tantō (antes decía "sin LLM") | A (regla no negociable; rev. 11-12-2026) |
| Solo tablets y PC; celulares excluidos (la app avisa bajo 768 px) | A (rev. 11-12-2026) |
| Tres pantallas: Bóveda de Transmutación, Estudio de Escena, Mesa Editorial y Exportación. La Pantalla 3 no se construye en esta fase | A (rev. 11-12-2026) |
| Narrativa serializada (Manga, Webtoon, Manhua, Cómic) en Pantalla 1, con curva de tensión y 5 plantillas: 3 Actos, Kishōtenketsu, Camino del Héroe, del Villano, del Ermitaño | A (confirmado por Pepe el 10-12-2026; rev. 11-12-2026) |
| Flujo Storyboard (desglose por plano, densidad de diálogo, planos en silencio y de corte), separado de la narrativa serializada | A |
| Lienzo por modo de hardware según la especificación (`core_philosophy_and_ux.os_like_modular_architecture.adaptive_studio_layout`): "PC solo" y "Tablet sola" | A (rev. 11-12-2026) |
| Modo "doble pantalla" (PC + tableta con pantalla) | Después de la demo (rev. 11-12-2026) |
| Estudio de Escena: 15 capas, 200 pasos de deshacer, presión, rechazo de palma (antes decía 100 pasos; eran 8 capas hasta que Omar pidió 12 a 15 el 18-12-2026. Las capas con fusión Normal sobre la activa se juntan en una sola imagen, así que más capas no suben la memoria en la misma proporción) | B (rev. 18-12-2026) |
| Estabilizador de trazo | B — Omar pidió herramientas profesionales el 16-12-2026; hecho en la tarea 1.7 (antes C) |
| Muñecos 3D (tarea 1.12): código propio, sin three.js ni otras librerías (agregar una dependencia pide permiso); cuerpo hecho de elipsoides sobre un esqueleto de 17 articulaciones, con proporciones promedio por estatura y cabeza más grande en niños; el peso se limita a un IMC de 13 a 48; los muñecos se guardan en un campo opcional `figures` de la capa «Muñecos» (respaldo v3 sin cambios); diseño y aspecto propios, sin copiar los muñecos de otra app | B — pedido por Omar el 17-12-2026 |
| Boceto a muñeco (tarea 1.13): código propio, sin librerías ni modelos de IA (la IA no dibuja: solo ubica el muñeco de referencia). El ajuste compara los trazos con el esqueleto del muñeco y prueba varias poses y giros de partida; queda editable. Se desbloquea después de detectar la perspectiva, como pidió Omar. Los favoritos (máximo 10, un color cada uno) se guardan en el navegador del equipo y no en el respaldo, para no cambiar el formato v3. Ante la duda entre frente y espalda elige de frente, y el botón «Frente ↔ espalda» la invierte sin mover la silueta. Mejoras del mismo día: los trazos tapados por la goma se descartan; los bocetos se agrupan por cercanía de la tinta y no solo de sus cajas, y las piezas chicas se suman al personaje más cercano; si el boceto parece de contorno o sombreado se compara con la silueta del muñeco en vez del esqueleto; un mapa de distancias hace el ajuste unas tres veces más rápido. Gesto táctil: dos dedos quietos entre 0,7 y 2,5 s ajustan (un toque corto de dos dedos sigue siendo deshacer). Se mide con un banco de 9 tipos de boceto de prueba (`sketchFit.bench.test.ts`, solo corre con `VITE_BENCH=1`) | B — pedido por Omar el 17-12-2026 |
| Reglas de dibujo (tarea 1.11): la regla es una ayuda de la vista y no se guarda en el dibujo (sin campos nuevos ni cambios de respaldo); el trazo que empieza a menos de 36 px de pantalla la sigue, a la misma distancia a la que empezó; con lápiz en uso, un dedo mueve la regla y dos la giran y agrandan; diseño propio, sin copiar el de otra app | B — pedido por Omar el 17-12-2026 |
| Selector de color (tarea 1.10): código propio, sin librerías; la opacidad elegida va en un campo opcional `opacity` de cada trazo (el color sigue en #rrggbb), y un trazo Redondo semitransparente se rellena como un solo contorno para que no se oscurezcan las uniones | B — pedido por Omar el 17-12-2026 |
| Asistente de perspectiva (tarea 1.9): las líneas guía y la cuadrícula son trazos comunes en una capa «Perspectiva» al fondo de la página, sin campos nuevos en el archivo; se ocultan, borran y deshacen como cualquier trazo | B — pedido por Omar el 16-12-2026 |
| Perspectiva más fácil y por viñeta (18-12-2026, pedido por Omar): el detector ya no busca solo cruces de líneas; prueba lecturas de 1, 2 y 3 puntos de fuga y elige la que explica las líneas con menos error, con un pequeño costo por cada punto extra para no inventar puntos. Las líneas pueden llegar hasta el punto de fuga. Cada viñeta de la Capa Cero lee sus propias guías (las que empezaron dentro de ella) y recibe su propia cuadrícula, recortada a la viñeta; una viñeta sin guías sigue la de la página. Banco `perspective.bench.test.ts` (solo con `VITE_BENCH=1`), 12 casos × 40 trazados a mano simulados: 169 → 331 de 480. Lo más débil: 3 puntos con solo dos líneas por punto | B — pedido por Omar el 18-12-2026 |
| Grabador del lienzo (tarea 1.15): se graba la página dibujada en un lienzo propio y no la pantalla, para que el video no muestre zoom ni menús. Se usan las funciones del navegador (`captureStream` y `MediaRecorder`), sin librerías: MP4 si el navegador lo permite, si no WebM. El timelapse no graba video mientras se dibuja: guarda cada versión del dibujo (que comparten sus trazos, así que pesan poco) y arma el video al final, lo que toma lo mismo que dura el video. El video no se guarda con el proyecto ni en el respaldo | B — pedido por Omar el 18-12-2026 |
| Diálogos y texto (tarea 1.14): los globos son datos (texto, tamaño, tipo, colita) en un campo opcional `texts` de una capa fija «Diálogos» arriba de todo, no pinceladas, para que el texto siempre se pueda corregir. Sin fuentes nuevas: usa letras del sistema con aire de rotulado. El formato de respaldo sigue en v3 | B — pedido por Omar el 18-12-2026 |
| Identidad visual (tarea 3.1): Omar eligió el 17-12-2026 una dirección propia en vez de las tres propuestas, y luego pidió que la interfaz use la paleta del ícono en su misma proporción: interfaz clara de día (papel y plata en la mayor parte, tinta para el texto, una línea dorada como el marco del ícono); jade oscuro reflectante para herramientas y contornos; dorado anaranjado con brillo para lo importante y lo que señala Tantō; prisma de todo el abanico solo para recompensas. Ícono: cuadrado redondeado con borde dorado y una escena en perspectiva: plumilla G plateada con guilloché grabado que entra desde fuera del cuadro y termina, en primer plano, una firma inventada de estilo romántico que se vuelve un latido de corazón y un corazón, sobre la última página de un manga inventado, en la esquina de un block blanco vista de cerca y en ángulo bajo, de día y con desenfoque (como la foto de referencia de Omar); el holograma son varios focos de luz cuyos degradados se cruzan y se deshacen sobre lo dibujado, sin exagerar; el ícono instalado es estático y la animación del holograma se ve dentro de la app (bienvenida y biblioteca). Efectos finos, sin neón, y sin animación si el equipo pide menos movimiento. También hay una versión Noche con la misma paleta (Día, Noche o Automática, que sigue al equipo), y las herramientas se muestran como símbolos con una etiqueta de nombre y función al pasar el puntero o con toque largo, que reacciona con un pulso si se pasa de nuevo. Todo en variables de `src/styles.css` (`docs/identidad-visual.md`) | B — pedido por Omar el 17-12-2026 |
| Ícono del 18-12-2026 (tarea 3.1), unido a `main` con el PR 10 a pedido de Omar, hecho según su boceto a mano: block sobre la mesa visto en diagonal desde el lado del autor, con doble borde dorado; el lapicero entero entra desde arriba a la derecha (laca jade con «PERFECT PENCIL» en dorado, virola de cromo y plumilla G plateada). En primer plano y nítida, una firma urbana de mangaka hecha del pulso: un zigzag de electrocardiograma con tres latidos, negro con sombra jade, que llega a la plumilla; abajo, un cuadro «FIN» con una línea de pulso que sube en flecha. Las viñetas del manga (un ojo, dos rostros con un corazón, la pareja bajo la luna) se desenfocan como con lente macro. La mesa termina en una línea de horizonte bajo una ventana grande y desenfocada (cielo y techos de día; luna y ventanas encendidas de noche), con un tintero de vidrio de cuello dorado sobre el horizonte, y el fondo se desvanece hacia la luz (Día) o la oscuridad (Noche). El ícono instalado es el de Día; la app usa el de Noche cuando el tema es Noche (`docs/identidad-visual.md`) | B — pedido por Omar el 18-12-2026 |
| Lista de proyectos con miniaturas y búsqueda | B (C6 original de Omar) |
| Plantillas de página B4, A5, tira webtoon y 16:9 (A4 se mantiene) | B (C5 original de Omar) — hecha en la tarea 1.3 |
| Rotación del lienzo con dos dedos | B (C4 original de Omar) |
| Nombres exactos de los 3 pinceles de entintado | C — hasta que Omar los confirme |
| Capa Cero: se audita y se extiende (dividir, unir, mover borde, aviso de gesto no reconocido, vínculo a cuadro); prohibido reescribirla | Instrucción de trabajo (10-12-2026) |
| No alterar las reglas del motor de tensión ni el esquema de Dexie (proyectos, cuadros, estados, miniaturas, viñetas, capas) hasta aprobar un esquema único (Maestro 3, C4–C6). Aclarado por Pepe el 11-12-2026: lo congelado son los cambios al esquema; las partes de C4–C6 que no lo cambian se pueden hacer (C5, plantillas, ya hecha en la tarea 1.3 sin cambiar el esquema). Antes eran dos filas; se unieron | Instrucción de trabajo (10-12-2026; rev. 11-12-2026) |

## Tantō
| Decisión | Etiqueta |
|---|---|
| Asertivo y con criterio propio. No adula, no finge cariño y no se mete en la vida personal; critica la obra, no a la persona (une "sobrio, directo, no complaciente" y "asistente con rol y criterio propios" del 10-12-2026) | A (rev. 11-12-2026) |
| Tres registros: Formal, Intermedio, Informal. La jerga sale de la preferencia de idioma (por defecto o por proyecto) | A (rev. 11-12-2026) |
| Modo Sigilo: silencio tras 3 descartes seguidos, señal mínima, reactivación manual | B (rev. 11-12-2026) |
| Modo Sigilo por cansancio o concentración (lo pide la especificación) | C — después de la demo (rev. 11-12-2026) |
| Las reglas fijas siguen siendo la base: deciden qué decir. La IA pequeña solo ayuda a redactar y a conversar. Todo pasa por `CopilotProvider`; si la IA no carga, Tantō funciona igual con las reglas (antes decía solo "reglas deterministas") | A (regla no negociable; rev. 11-12-2026) |
| Onboarding obligatorio de 6 preguntas, editable en Configuración; preguntas de `docs/onboarding-propuesta.md` (tarea 2.2) | A el onboarding obligatorio · B las preguntas (aprobadas por Pepe el 11-12-2026) |
| Tamagotchi apagado por defecto; se activa en Configuración. Pendiente: avisar a Omar, porque la especificación lo pone en el cuestionario | A (rev. 11-12-2026) |
| Banco de 144 mensajes (8 × 6 categorías × 3 registros) redactado por Claude e importado como archivo de datos | Reemplazada (10-12-2026): se archivó; la demo usa los mensajes que ya están en la app |

## Datos, derechos y exportación
| Decisión | Etiqueta |
|---|---|
| Todo privado por defecto: nada sale del equipo sin que la persona lo decida | A (rev. 11-12-2026) |
| Aporte voluntario a una base común (por proyecto, capa, trazo u otro) | C — requiere revisión legal; no se construye |
| Diseño de niveles de aporte a la base común | C |
| Prometer exportación `.psd` | Reemplazada por la A del 10-12-2026: promesa firme, no se programa para la demo |
| Exportación `.clip` (formato cerrado), solo como investigación | C |
| Mínimo de obras propias para que la app aprenda el estilo de color del autor ("ADN de autor"; tema abierto de la especificación) | Sin decidir — después de la demo (Pantalla 3) |

## Respaldo, demo y medición (Maestro 4, 10-12-2026)
| Decisión | Etiqueta |
|---|---|
| Respaldo `.perfectpencil` (ZIP con JSON e imágenes) con la librería `fflate` | Reemplazada (10-12-2026): se mantiene el formato `.json` actual |
| Lighthouse se mide a mano en Chrome DevTools (incógnito); no se agrega como dependencia | B |
| Modo Demo usa un espacio de trabajo aislado en Dexie; nunca borra ni sobrescribe proyectos reales | B |
| Modo Demo y tests de Tantō se desacoplan si faltan las 6 preguntas o el banco de mensajes | Resuelta (rev. 11-12-2026): las preguntas están aprobadas y la demo usa los mensajes que ya están en la app |

## Decisiones con Omar y Pepe (10-12-2026)
| Decisión | Etiqueta |
|---|---|
| El proyecto no existe en GitHub. Se creará un repositorio privado más adelante; antes, dejar documentación y estructura ordenadas. Pendiente: preguntar a Omar si ya tiene un repositorio | A |
| Tantō "real, pero pequeño": IA pequeña local dedicada a la app, combinada con reglas y textos preprogramados; emula solo lo necesario para la demo y el video. Cambió la regla anterior de "cero LLM". Arquitectura aprobada el 11-12-2026 (`docs/tanto-ia-pequena.md`) | A |
| Tamagotchi: no es un módulo aparte, es una forma de Tantō más cercana y centrada en el usuario (como un asistente animado en pantalla), siempre integrado con Tantō. Cercano en la forma, pero con las mismas reglas de Tantō: no adula ni finge cariño | A (rev. 11-12-2026) |
| Idioma y jerga: varios idiomas y variantes regionales. Hay una preferencia por defecto y otra por proyecto (cada proyecto puede usar otra jerga). Aplica a la interfaz, a Tantō, a la voz y a los textos de la obra. Es totalmente manual y editable | A |
| Respaldo: se mantiene el formato `.json` actual; no se rehace como `.perfectpencil` ni se agrega `fflate` | A |
| Exportar a `.psd` con capas: promesa firme del producto (se presenta así en las postulaciones; no se programa para la demo) | A |
| Capas en la Pantalla 2: deben funcionar en la demo de la app; el video no necesita mostrarlas todas | A |
| Video: no existe; el guion `DEMO_60S.md` se reescribió en `GUION_VIDEO.md` (11-12-2026) para que sea explicativo, convenza y muestre lo exclusivo de la app | A |
| Tipo de obra que encabeza el video: híbrido, Storyboard primero (decisión del fundador del 06-12-2026, en `DEMO_60S.md`; tema abierto de la especificación). Confirmado en el guion nuevo (`GUION_VIDEO.md`) | A (rev. 11-12-2026) |
| Sin servidor durante la demo | A |
| Marca "Perfect Pencil": riesgo aceptado (rubro distinto al de Faber-Castell); plan B: cambiar el nombre | A |
| La demo podrá servir más adelante para recoger opiniones de autores; hoy no es foco y no hay meta de 15 artistas (une dos filas que se contradecían) | A (rev. 11-12-2026) |
| Prioridad: que Claude entienda el software completo antes de definir el video; las entrevistas quedan en pausa; el foco pasa a los fondos e incubadoras disponibles | Cumplida (11-12-2026): guion nuevo aprobado (`docs/GUION_VIDEO.md`) |
| Financiamiento: foco en fondos bien definidos (Corfo Semilla Inicia primero; Sercotec Capital Semilla y Start-Up Chile Build después). Ruta en `docs/ruta-postulacion.md` | A |
| Falta un cofundador técnico: es prioridad buscarlo | A |
| Microsoft for Startups: postular cuando Tantō necesite la nube | A |
| Fuera de foco: aceleradoras extranjeras con sede física | A |
| Datos contradictorios: se anotan en `docs/verificar-a-mano.md` y no se usan hasta confirmarlos | Instrucción de trabajo |

## Aprobaciones de Pepe (11-12-2026)
| Decisión | Etiqueta |
|---|---|
| Onboarding reformulado según `docs/onboarding-propuesta.md` (6 preguntas; idioma y Tamagotchi pasan a Configuración). Mover el Tamagotchi fuera del cuestionario cambia la especificación: avisar a Omar | B |
| Arquitectura de Tantō en 4 capas según `docs/tanto-ia-pequena.md` (video: capas 1, 2 y 4; demo: capa 3 con IA pequeña en PC). Agregar un modelo o librería sigue pidiendo permiso | B |
| La dirección de arte del Tamagotchi (2.5) se decide junto con el estilo visual (3.1) | B |
| Tamagotchi (17-12-2026, elegido por Omar): la plumilla G del ícono con cara de tinta y 5 estados en el panel de Tantō. Bromas solo con Tamagotchi + registro informal, sobre la obra o la rutina del estudio, máximo una cada 10 min, nunca mientras dibujas ni en Modo Sigilo. Sin gestos de cariño. Se activa en el cuestionario y en Configuración | B |
| Prueba en tablet real (3.4): se hace el 12-12-2026 | Instrucción de trabajo |

## Negocio
| Decisión | Etiqueta |
|---|---|
| Cero usuarios de pago hasta postular a Semilla Inicia | A (regla no negociable) |
| Presupuesto $0 en infraestructura y APIs hasta el 25-12-2026 | A (regla no negociable) |
| Qué cambia después del 25-12-2026 (la especificación menciona Supabase para la Fase 1). Hasta decidirlo, sigue sin servidor | Sin decidir (rev. 11-12-2026) |
| Precios por suscripción, proyección de primeros usuarios y estructura del equipo para postular (temas abiertos de la especificación) | Sin decidir — se trabajan en las tareas 4.2 y 4.3 |
| Reparto de tareas de construcción con un colaborador (tema abierto de la especificación) | Sin decidir — depende del cofundador técnico |
