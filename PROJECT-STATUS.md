# Estado: Damian Larocca, portfolio

**Actualizado:** 2026-12-19 · **Etapa:** Gate P aprobado por ahora · Bloque 1 de la auditoría (apertura en pared) listo para revisar

## Ahora

Prueba 'Entrar al cubo' en la rama prueba/entrar-al-cubo, pendiente de aprobación

**Auditoría del 2026-12-19** (`docs/auditoria-2026-12-19/AUDITORIA.md`) y prototipo nuevo de S03 (`prototipos/apertura-pared/`). Se lleva al sitio en dos bloques.

**Bloque 1, hecho (sin commit):** S03 es una apertura en pared. El cubo (12 × 12 × 12 en computadora, 8 × 8 × 8 en celular) se aplana en una pared de 32 × 18 × 3 o 16 × 8 × 4, cada pieza gira y muestra su parte de A01/V01, y se cierra en una imagen limpia. S03 queda fija 440vh con el texto a la izquierda. En S04 la pared vuelve a ser cubo, una capa por paso. S02 en calma: cubo entero al 70 %, a la derecha, texto en columnas 1 a 6. Se sacó la miniatura plana (`escena/miniatura.ts`), el anillo alrededor del texto, el hueco y el recorte. Bloom bajado 40 %. Código nuevo en `escena/pared.ts`; valores en `cubo.pared` de `controles.ts`.

**Bloque 2, pendiente:** cursor (mira: círculo chico, sin fondo, borde blanco fino), sacar la grilla del fondo, S04 con paso activo en `texto`, menú fijo, “Pausar movimiento” abajo a la derecha con 44 px, texto chico debajo del botón del hero.

**Próxima acción:** Damian revisa el Bloque 1 (`npm run dev`, y `npm run dev:celular` en el teléfono) y decide el material (ver cuadros por segundo abajo).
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
| S02 Enfoque | Listo para revisar (en calma, 2026-12-19) | No lleva | Simulado, falta teléfono real | Sí |
| S03 Proyectos | Listo para revisar (apertura en pared, 2026-12-19) | A01 y V01 listos | Simulado, falta teléfono real | Sí (pared fundida pieza por pieza) |
| S04 Proceso | Listo para revisar | No lleva | Simulado, falta teléfono real | Sí (fundido al cubo armado) |
| S05 Contacto | Listo para revisar | No lleva | Simulado, falta teléfono real | Sí |
| Página de Caudal | Sin empezar: faltan videos de P04 y datos de P05 | | | |

## Probado y sin probar

- **2026-12-19, Bloque 1, Chrome sin ventana con la GPU de la PC (Intel UHD 630 integrada, D3D11):** 1440 × 900 y celular simulado de 390 × 844 (escala 3, táctil). Capturas de S01, S02, S03 en 0 a 1, S04, S05 y vuelta hacia arriba: la pared no tapa texto en ninguna fase, la imagen queda limpia y todo vuelve atrás. Movimiento reducido (pared fundida, sin arco ni giro) y pausa (el scroll sigue armando la pared). Sin errores en consola. `npm run build` sin errores.
- **Cuadros por segundo en esa PC (1440 × 900):** antes, con 125 piezas, 42. Con 1728 piezas y bisel de 3 segmentos, 23. Con sombra 1024 y bisel de 2 (lo que quedó), 29 a 31 en la apertura y 27 en el hero. Con material estándar en lugar del físico, 39 (no aplicado: cambia el material aprobado). Celular simulado: 56. No llega a 60 en esta GPU; tampoco llegaba antes.
- **Sin probar en el Bloque 1:** que V01 se pause con la pausa (el video no está en el DOM y el script no lo puede leer; revisado en el código), arrastre y cursor sobre la pared, teléfono real, Safari.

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
| 2026-12-19 | S03: apertura en pared (prototipo `apertura-pared`). Reemplaza la miniatura plana rodeada de piezas | Auditoría: S03 parecía una tarjeta con partículas. Ahora la imagen sale de las piezas |
| 2026-12-19 | Cubo de 12 × 12 × 12 en computadora y 8 × 8 × 8 en celular | Se reparten exacto en la pared de 32 × 18 × 3 y 16 × 8 × 4 |
| 2026-12-19 | Los valores de la pared van en `controles.ts` (`cubo.pared`), no en `cubo.config.ts` | Sigue la decisión del 2026-12-18: un solo archivo de controles |
| 2026-12-19 | ScrollTrigger mide S03 y S04 fijas; el resorte suaviza (no scrub) | Sigue la decisión del 2026-12-18: scrub se veía rígido. Va y vuelve sin saltos |
| 2026-12-19 | En S04 la pared vuelve a ser cubo capa por capa, una por paso | El prototipo no tiene S04. Es la propuesta de la auditoría para S04 |
| 2026-12-19 | La imagen de la pared pasa por la inversa del mapeo de tono ACES y se mezcla después de la niebla | El posproceso la lavaba y la niebla la agrisaba. Techo 0,75 para que los blancos no brillen con el bloom |
| 2026-12-19 | S02 marca su propio lugar del cubo (`data-lugar-enfoque`) | En el celular el texto de S02 es alto y el cubo de S01 tapaba el titular |
| 2026-12-19 | Bisel de 2 segmentos y sombra de 1024 en computadora | 1728 piezas bajaban a 23 cuadros. La sombra sola sumó 2; el bisel, 6 |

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
