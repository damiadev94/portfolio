# Estado: Damian Larocca, portfolio

**Actualizado:** 2026-12-17 · **Etapa:** S01 con cubo, listo para mirar. Sigue S03

## Ahora

S01 tiene el cubo en Three.js: respira, gira solo, se arrastra con inercia, entra desde el centro y respeta la pausa y el movimiento reducido. Sin WebGL muestra A02. JS total: 135 KB comprimido (tope: 250).

**Próxima acción:** S02 (paso, respira más lento) y apertura de S03 con A01 y V01, para completar lo que pide el Gate P.
**Trabado por:** nada. Falta que Damian mire S01 en su computadora y en un teléfono real.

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
| S01 Hero | Listo para revisar | A02 lista (`public/a02-cubo.jpg`) | Simulado, falta teléfono real | Sí |
| S02 Enfoque | Falta (`Enfoque.astro` es del concepto viejo, sin importar y con tokens que ya no existen) | No lleva | Falta | Falta |
| S03 Proyectos | Falta | A01 y V01 listos | Falta | Falta |
| S04, S05 y página de Caudal | No empezar antes del Gate P | | | |

## Probado y sin probar

- **Probado en Chrome headless con render por software (SwiftShader):** S01 a 1440 × 900, 1024 × 768 y celular simulado de 390 × 844. También arrastre, pausa con arrastre, movimiento reducido y sin WebGL (`--disable-3d-apis`). Sin errores en consola.
- **Sin probar:** cuadros por segundo reales (por software da 3 por segundo, no sirve de referencia), la entrada de 1,2 s a velocidad real, el arrastre con el dedo, Safari y un teléfono real.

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
| 2026-12-18 | Un solo archivo de controles: `src/config/controles.ts` | Todo lo que se ajusta a ojo en un lugar. Llega al CSS como `--fondo` y `--ui-*`. Reemplaza a `cubo.config.ts` |
| 2026-12-18 | Apertura: 1,75 a 2,5 veces la distancia | Lo del prototipo, que Damian aprobó viéndolo. DESIGN-SPEC actualizado |
| 2026-12-18 | Entrada del texto: 600 ms por línea y 67 ms de desfase | Termina a los 1,2 s, como pide S01 |
| 2026-12-17 | Cubo centrado con `camera.setViewOffset` sobre el lugar que marca el HTML | Queda en las columnas 7 a 12 en cualquier ancho, sin deformarse ni tapar el texto |
| 2026-12-17 | En pausa el arrastre sigue girando el cubo | La pausa frena lo automático, no lo que hace la persona. Solo se dibuja mientras se mueve |
| 2026-12-17 | A02 exportada del propio cubo con Chrome headless | Mismo cubo, sin herramientas nuevas. En la página los bordes se funden con una máscara de opacidad, como la niebla |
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
