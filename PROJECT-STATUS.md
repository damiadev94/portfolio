# Estado: Damian Larocca, portfolio

**Actualizado:** 2026-12-18 · **Etapa:** Gate P aprobado por ahora · S04 y S05 listos para revisar

## Ahora

El inicio tiene S01, S02 y S03 sobre un solo cubo. En S01 reacciona al cursor. Al llegar a S02 se abre, va al centro y rodea el texto; en S03 viaja con ease-in-out hasta la miniatura y la rodea, con la nebulosa `acento` detrás. Materiales nuevos: estudio con paneles, contraluz, barniz y cepillado. V01 corre con el cursor encima (en el celular, solo). Pausa, movimiento reducido (fundidos) y sin WebGL resueltos. JS total: 188 KB comprimido (tope: 250); GSAP baja aparte. Con `?fps` en la dirección aparece un contador de cuadros para medir en equipos reales.

**En la rama `feat/inmersion`:** luz que sigue al cursor, piezas que se atrasan con el scroll rápido, mantener apretado para cargar y estallar, piezas que quedan corridas tras un arrastre fuerte, giroscopio en el celular, V01 que se recorre con el cursor, transición entre páginas hacia el proyecto (falta la página de Caudal con `view-transition-name: proyecto`), cámara propia en S04 y S05, y cursor propio. Probado en simulación, falta teléfono real.

**Próxima acción:** Damian revisa S04 y S05 (`npm run dev`, y `npm run dev:celular` en el teléfono). Después, la página de Caudal: faltan las capturas en video de P04.
**Trabado por:** nada.

## Gates

| Gate | Estado | Fecha |
|---|---|---|
| A. Estrategia | Aprobado | 2026-12-17 |
| B1. Dirección creativa | Aprobado (v2, “Cubo”) | 2026-12-17 |
| B2. Guion, diseño y arquitectura | Aprobado como base (v2) | 2026-12-17 |
| 0. Instalación | Aprobado (v2: suma Three.js y cambia fuentes) | 2026-12-17 |
| P. Prueba | Aprobado por ahora | 2026-12-18 |

## Escenas

| Escena | Código | Assets | Celular | Versión quieta |
|---|---|---|---|---|
| S01 Hero | Listo para revisar | A02 lista (`public/a02-cubo.jpg`) | Simulado, falta teléfono real | Sí |
| S02 Enfoque | Listo para revisar | No lleva | Simulado, falta teléfono real | Sí |
| S03 Proyectos | Listo para revisar | A01 y V01 listos | Simulado, falta teléfono real | Sí (fundido a A01) |
| S04 Proceso | Listo para revisar | No lleva | Simulado, falta teléfono real | Sí (fundido al cubo armado) |
| S05 Contacto | Listo para revisar | No lleva | Simulado, falta teléfono real | Sí |
| Página de Caudal | Sin empezar: faltan videos de P04 y datos de P05 | | | |

## Probado y sin probar

- **Probado en Chrome headless con render por software (SwiftShader):** S01 a 1440 × 900, 1024 × 768 y celular simulado de 390 × 844. S02 y S03 en computadora y celular simulado: apertura, cierre al volver, pausa (se sigue abriendo), movimiento reducido (fundido) y sin WebGL. Arrastre con mouse comprobado contra el canvas (2026-12-18). Cursor de mano y V01 sobre la miniatura. Sin errores en consola.
- **Sin probar:** cuadros por segundo reales (por software da 2 o 3 por segundo, no sirve de referencia), la suavidad real de la apertura, el arrastre con el dedo, el toque en la miniatura, Safari y un teléfono real.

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
| 2026-12-18 | `<main>` deja pasar el puntero al canvas | Tapaba el canvas: el arrastre de S01 no llegaba al cubo desde el commit del hero. Lo informado antes como probado no lo estaba |
| 2026-12-18 | Apertura más suave: scrub 1,6 s, curva `sine.inOut` y piezas desfasadas (`escalonado` 0,4) | Pedido de Damian. Sin tocar el scroll: la apertura alcanza a la página de a poco |
| 2026-12-18 | V01: con cursor corre mientras está encima; con el dedo corre solo al abrirse | SCENES pide cursor encima; en el celular no hay “encima” y V01 nunca se vería |
| 2026-12-18 | ~~El texto de S02 y S03 entra en 0,9 s con 0,12 s de desfase~~ Reemplazado: el texto entra atado al scroll, de a una línea (`ui.revelar`) | Pedido de Damian: que acompañe el scroll. Quieto, el texto está entero |
| 2026-12-18 | S04 arma el cubo en 5 capas, una por paso, con la misma cuenta que el texto (`lib/pasos.ts`). S04 y S05 marcan su propio lugar del cubo | En el celular el texto de S04 es más alto que el de S01: con el lugar de S01 el cubo tapaba el título. En computadora los lugares coinciden |
| 2026-12-18 | S04 y S05 antes que la página de Caudal | Sus textos están completos; a Caudal le faltan los videos de P04 y los datos de P05 |
| 2026-12-18 | Cubo de 8 × 8 × 8 en computadora y 7 × 7 × 7 en celular (antes 13 y 9). Cráter más intenso: más ancho, piezas que saltan hacia la cámara y más brillo adentro | Pedido de Damian: menos carga y un efecto del mouse más fuerte. A02 exportada de nuevo con el cubo de 8 |
| 2026-12-18 | Cursor: cráter en el cubo armado con nebulosa y chispas adentro; grilla blanca en el fondo alrededor del cursor | Pedido de Damian (referencia de clima: el encendido de PS2, sin copiar). Chispas: excepción a “sin partículas”, solo adentro del cubo y en `acento`. La grilla va en el canvas, no en CSS: no repinta la página. El piso dejó de escribir profundidad para que la grilla se vea sobre él |
| 2026-12-18 | El cubo se abre en S02 y sigue abierto hasta S03 (opción B) | Pedido de Damian: texto al centro rodeado de piezas y viaje suave hasta la miniatura. Una sola apertura respeta el arco. SCENES, DESIGN-SPEC, CREATIVE-DIRECTION y CLAUDE.md actualizados |
| 2026-12-18 | Clic en el cubo armado baja a S02; el scroll del cubo se suaviza con un resorte en lugar de `scrub`, curvas `power2.inOut` | Pedido de Damian: se veía rígido. `scrub` sale de golpe y solo frena suave; el resorte también arranca suave. Es el mismo scroll nativo: no es smooth scroll propio |
| 2026-12-18 | Nebulosa `acento` adentro del cubo | Pedido de Damian. Roza “sin brillos de neón”: queda como única luz que brilla, solo adentro del cubo, tenue detrás del texto. Sin posproceso |
| 2026-12-18 | Materiales: estudio propio con paneles, contraluz, barniz y cepillado en computadora | Más definición en el bisel. El celular sigue con material estándar por rendimiento |
| 2026-12-18 | Reacción al cursor sobre el cubo armado | Pedido de Damian. Decorativa: no hay en el celular ni quieto |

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
