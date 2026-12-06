# Guía de arranque — Perfect Pencil con Claude Code

## 1. Antes de pagar (gratis)
1. Instala **Node.js LTS** desde nodejs.org (lo necesita la app, no Claude Code).
2. Instala **Git**. En Windows: Git for Windows (git-scm.com). Claude Code lo usa para
   trabajar mejor en Windows.
3. Crea una carpeta llamada `perfect-pencil` y copia dentro TODO este kit
   (`CLAUDE.md`, la carpeta `docs/` y esta guía).

## 2. Pagar el plan
1. Entra a claude.ai/upgrade y revisa el precio en pesos con impuestos.
2. Elige **Pro mensual**. Incluye Claude Code y Claude Design.

## 3. Instalar Claude Code
Abre una terminal y pega el comando según tu sistema:

- **Windows (PowerShell):** `irm https://claude.ai/install.ps1 | iex`
- **Mac / Linux:** `curl -fsSL https://claude.ai/install.sh | bash`

Cierra la terminal, abre una nueva y escribe `claude --version`. Si sale un número,
quedó instalado.

Alternativa sin terminal: Claude Code también existe como app de escritorio y en la web
(claude.ai/code), aunque la versión web trabaja sobre un repositorio de GitHub.

## 4. Primera sesión
```
cd ruta/a/perfect-pencil
claude
```
La primera vez te pide iniciar sesión en el navegador con tu cuenta Pro.
Después pega el prompt de "Sesión 1" de `docs/PROMPTS_LISTOS.md`.

## 5. Ritmo sugerido
- 1 o 2 tareas del plan por día, según el límite.
- Tareas 0–4 son lo esencial para el demo de storyboard. Si el mes se acorta,
  prioriza esas.
- Claude Design: úsalo una sola vez para una maqueta de la Pantalla 1 como referencia
  visual. El límite es compartido con Claude Code.
