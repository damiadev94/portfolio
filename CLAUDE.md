# Damian Larocca, portfolio

Portfolio personal de Damian Larocca: sitios web con experiencia inmersiva. Concepto “Cubo”: un cubo de piezas 3D que respira y se abre para mostrar cada proyecto. Referencia visual: `prototipos/cubo.html`.

Hablá en español rioplatense. Respuestas cortas, con una recomendación y su motivo.

## Antes de tocar nada

1. `PROJECT-STATUS.md`: en qué estamos y qué sigue.
2. `docs/SCENES.md`: la escena que vas a tocar, con sus textos aprobados.
3. `docs/DESIGN-SPEC.md` y `docs/CREATIVE-DIRECTION.md`, si la tarea es visual.

No reabras decisiones aprobadas sin un problema nuevo y concreto.

## Stack

Astro estático · CSS propio con tokens en `src/styles/tokens.css` · Three.js para el cubo (una malla instanciada) · GSAP con ScrollTrigger para la apertura y las capas · fuentes de Fontsource alojadas en el sitio (Funnel Display, Funnel Sans, Instrument Serif). TypeScript estricto. npm. Sin Tailwind, Lenis, React ni base de datos.

## Comandos

- `npm run dev`: desarrollo
- `npm run dev:celular`: visible desde un teléfono en la misma red (`astro dev --host`)
- `npm run build`: revisa tipos y compila. Tiene que pasar antes de dar algo por terminado

## Estructura

- `src/config/site.ts`: nombre, enlaces de WhatsApp, Instagram y LinkedIn
- `src/styles/tokens.css`: colores, tipografía, grilla y curvas de `DESIGN-SPEC.md`
- `src/config/controles.ts`: todos los valores que se ajustan a ojo (cubo, escena 3D e interfaz). Único lugar para esos números; llegan al CSS como variables `--ui-*` y `--fondo`. Nombres y rangos en `docs/CONTROLES.md`
- `src/escena/`: el cubo. `cubo.ts` (malla, respiración, apertura) y `escena.ts` (renderer, luces, cámara). Leen sus valores de `controles.ts`. Un solo canvas fijo para todo el inicio
- `public/proyectos/caudal/`: miniatura A01 y loops V01
- `prototipos/`: bocetos aprobados como referencia. No se importan desde `src/`
- `src/scenes/sNN-nombre/`: una carpeta por escena
- `src/pages/index.astro` y `src/pages/proyectos/caudal.astro`

## Convenciones

- Código, clases y documentos en español.
- El texto va siempre en HTML. El canvas solo dibuja el cubo y la miniatura.
- En computadora el texto ocupa las columnas 1 a 6 y el cubo las 7 a 12. Ninguna pieza tapa un texto.
- Un solo color de acento. Sin degradados de color, vidrio ni neón. Radio 0 en la interfaz.
- Cada escena con movimiento tiene versión quieta, versión sin WebGL y respeta el control “Pausar movimiento”.

## Contenido

Los textos de `docs/SCENES.md` están aprobados: no los cambies sin avisar. No uses “cinematográfico”, “pixel perfect” ni “Let's talk”. Todo proyecto ficticio lleva “Marca ficticia”. No inventes métricas, clientes ni testimonios.

## Gates

- A, B1, B2 y 0: aprobados. B1 y B2 se rehicieron el 2026-12-17 (de “Orden” a “Cubo”). B2 está aprobado como base: se ajusta mirando el Gate P.
- **P, pendiente:** S01, el paso por S02 y la apertura de S03 con A01 y V01, con pausa, movimiento reducido y versión sin WebGL, en computadora y en un teléfono real. No construyas S04, S05 ni la página de proyecto hasta que Damian lo apruebe.

## Pedí permiso antes de

Instalar dependencias, agentes, skills o plugins · usar servicios pagos · publicar · hacer commits o push.

## Verificación

No digas que algo funciona si no lo probaste. Aclará si lo viste en un teléfono real o en una simulación.
