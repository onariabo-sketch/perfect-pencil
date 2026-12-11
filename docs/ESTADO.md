# Estado del proyecto

Última actualización: 10-12-2026. Verificado en este computador: `npm run build` correcto y **223 de 223 pruebas** pasan (28 archivos). Lista de tareas: `docs/tareas.md`.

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
  - Modo Sigilo tras 3 descartes.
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

## Pantalla 2 — Estudio de Escena: etapas 2A, 2B y 2C
- **2A, lienzo y trazo:**
  - página A4 con trazos vectoriales con presión;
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
  - hasta 8 capas: crear, borrar con confirmación, renombrar, reordenar, ocultar, bloquear y opacidad;
  - el pincel y el borrador actúan solo en la capa activa; una capa bloqueada u oculta no se dibuja y avisa;
  - todo se deshace; la Capa Cero sigue encima y aparte;
  - panel al costado en PC, cajón en modo Tablet sola;
  - los dibujos y respaldos antiguos se abren como «Capa 1».
  - Latencia medida con 4 capas: mediana 8,7 ms (igual que en 2A).

## Pantalla 3 — Mesa Editorial y Exportación: no construida

## Pendiente principal (detalle en `docs/tareas.md`)
- **Estudio:**
  - plantillas de página (hoy todo es A4);
  - rotación del lienzo;
  - flujo «Dibujar esta escena».
- **Tantō e idioma:**
  - voz más asertiva;
  - que la interfaz y Tantō cambien de idioma según el proyecto (hoy hay uno solo, así que todavía no se nota);
  - IA pequeña;
  - Tamagotchi como forma de Tantō.
- **Onboarding:** reformulado (propuesta en revisión).
- **Demo y postulación:**
  - Modo Demo aislado;
  - dirección de arte;
  - guion del video;
  - one-pager.

## Riesgos conocidos
- **No se ha probado en una tablet física:** lápiz, tacto, instalación como app y el cajón de capas.
- **Memoria de las capas:** la página usa tres imágenes extra del tamaño de la pantalla (unos 50 MB en una tablet de alta resolución). Hay que confirmarlo en una tablet real.
- **Deshacer de la Bóveda en memoria:** el historial se pierde al recargar.
- **Modo Sigilo limitado:** solo reacciona a descartes; no detecta fatiga.
- **Tantō y personajes:** solo reconoce a los personajes que hablan.
- **Parser heurístico:** los formatos de guion muy raros pueden cortar mal las escenas. Todo se puede editar.
- **Carga inicial:** el archivo principal pesa unos 505 KB.
- **Modo doble pantalla:** no construido (PC + tableta con pantalla).
- **Equipo:** sin cofundador técnico.
