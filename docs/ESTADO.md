# Estado del proyecto

Última actualización: 10-12-2026. Verificado en este computador: `npm run build` correcto y **203 de 203 pruebas** pasan (26 archivos). Lista de tareas: `docs/tareas.md`.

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
- **Respaldo:**
  - exportar e importar `.json` (formato v2);
  - pedido de almacenamiento persistente;
  - recordatorio cada 7 días.

## Pantalla 2 — Estudio de Escena: etapas 2A y 2B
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

## Pantalla 3 — Mesa Editorial y Exportación: no construida

## Pendiente principal (detalle en `docs/tareas.md`)
- **Estudio:**
  - capas de dibujo (hoy hay una sola);
  - plantillas de página (hoy todo es A4);
  - rotación del lienzo;
  - flujo «Dibujar esta escena».
- **Tantō e idioma:**
  - voz más asertiva;
  - idioma y jerga por proyecto;
  - IA pequeña;
  - Tamagotchi como forma de Tantō.
- **Onboarding:** reformulado (propuesta en revisión).
- **Demo y postulación:**
  - Modo Demo aislado;
  - dirección de arte;
  - guion del video;
  - one-pager.

## Riesgos conocidos
- **No se ha probado en una tablet física:** lápiz, tacto e instalación como app.
- **Deshacer de la Bóveda en memoria:** el historial se pierde al recargar.
- **Modo Sigilo limitado:** solo reacciona a descartes; no detecta fatiga.
- **Tantō y personajes:** solo reconoce a los personajes que hablan.
- **Parser heurístico:** los formatos de guion muy raros pueden cortar mal las escenas. Todo se puede editar.
- **Carga inicial:** el archivo principal pesa unos 505 KB.
- **Modo doble pantalla:** no construido (PC + tableta con pantalla).
- **Equipo:** sin cofundador técnico.
