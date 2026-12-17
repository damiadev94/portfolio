# Estado: Damian Larocca, portfolio

**Actualizado:** 2026-12-17 · **Etapa:** Gate 0 v2 aplicado. Sigue S01 con el cubo

## Ahora

Dependencias nuevas instaladas, código del hero de puntos borrado. `index.astro` muestra solo el texto de S01 con Funnel Display, Funnel Sans e Instrument Serif. Todavía no tiene cubo. `src/escena/` existe, con los archivos vacíos.

**Próxima acción:** S01: cubo en Three.js a partir de `prototipos/cubo.html`.
**Trabado por:** nada.

## Gates

| Gate | Estado | Fecha |
|---|---|---|
| A. Estrategia | Aprobado | 2026-12-17 |
| B1. Dirección creativa | Aprobado (v2, “Cubo”) | 2026-12-17 |
| B2. Guion, diseño y arquitectura | Aprobado como base (v2) | 2026-12-17 |
| 0. Instalación | Aprobado (v2: suma Three.js y cambia fuentes) | 2026-12-17 |
| P. Prueba | Pendiente | |

## Escenas

| Escena | Código | Assets | Celular | Versión quieta |
|---|---|---|---|---|
| S01 Hero | Texto listo, falta el cubo | A02 pendiente | Falta | Texto sí, cubo falta |
| S02 Enfoque | Falta (`Enfoque.astro` es del concepto viejo, sin importar y con tokens que ya no existen) | No lleva | Falta | Falta |
| S03 Proyectos | Falta | A01 y V01 listos | Falta | Falta |
| S04, S05 y página de Caudal | No empezar antes del Gate P | | | |

## Probado y sin probar

- **Probado:** el prototipo `prototipos/cubo.html` en un navegador simulado (computadora 1440 × 900 y celular 390 × 844). Sin placa de video real, así que los cuadros por segundo no sirven de referencia.
- **Sin probar:** el cubo en un teléfono real y en Safari.

## Pendientes de contenido

1. Capturas en video de Caudal para P04. A01 y V01 ya están.
2. Conceptos descartados de Caudal, si se muestran.
3. Enlace directo `wa.me` con mensaje armado, en lugar de wa.link.

## Decisiones

| Fecha | Decisión | Motivo |
|---|---|---|
| 2026-12-17 | Astro estático | Es contenido fijo, sin usuarios ni pagos |
| 2026-12-17 | Three.js con una malla instanciada | El cubo necesita volumen, luz y sombra. Una sola llamada de dibujo para todas las piezas |
| 2026-12-17 | A01 y V01 recortados de la grabación | La grabación tiene marca de agua abajo a la derecha. V01 va y vuelve para que el loop no corte |
| 2026-12-17 | Sin Tailwind ni Lenis | Pocos componentes con tokens propios. El scroll nativo es más accesible |
| 2026-12-17 | Funnel Display, Funnel Sans e Instrument Serif | Damian pidió una tipografía con más carácter. Archivo se veía plana |
| 2026-12-17 | Lanzar en español, inglés después | Lo pidió Damian. Astro tiene i18n integrado para sumarlo |
| 2026-12-17 | Sin agentes ni skills nuevos | Ninguna tarea los justifica todavía |
| 2026-12-17 | Concepto “Cubo” con cubos instanciados, no partículas | Se ven sólidos con luz y sombra y es una sola llamada de dibujo |
| 2026-12-17 | Se reabre B1 | Damian vio “Orden” en el navegador: plano y simple. Pide 3D en todo el sitio. B2 y Gate 0 se revisan después |

## Dependencias

Versiones revisadas en npm el 2026-12-17. Se fijan exactas en `package.json`.

| Paquete | Versión | Licencia | Para qué |
|---|---|---|---|
| astro | 7.5.2 | MIT | Sitio estático. Requiere Node 22.23 o superior |
| three | 0.187.0 | MIT | El cubo: malla instanciada, luces, sombra |
| @types/three | 0.187.0 | MIT | Tipos de Three.js (desarrollo) |
| gsap | 3.15.1 | Licencia estándar gratuita de GSAP | ScrollTrigger: apertura del cubo y capas de S04 |
| @fontsource-variable/funnel-display | 5.3.1 | OFL-1.1 | Titulares |
| @fontsource-variable/funnel-sans | 5.3.1 | OFL-1.1 | Texto, botones y etiquetas |
| @fontsource/instrument-serif | 5.3.1 | OFL-1.1 | Palabra destacada en itálica |
| @astrojs/sitemap | 3.7.8 | MIT | Sitemap para buscadores |
| typescript | La que pida Astro | Apache-2.0 | Tipos en modo estricto |

Se sacaron el 2026-12-17: `@fontsource-variable/archivo` y `@fontsource-variable/jetbrains-mono`. Las fuentes se cargan con el CSS de Fontsource. Ya no se recortan a mano: se borró `scripts/recortar-fuentes.mjs`.

`subset-font` 2.10.0 (desarrollo) quedó instalado sin uso. Falta decidir si se desinstala.
