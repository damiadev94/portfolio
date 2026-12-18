# Sistema visual: Damian Larocca

**Estado:** aprobado como base, se ajusta en el Gate P · **Gate B2:** 2026-12-17 (segunda versión, concepto “Cubo”)
Referencia visual: `prototipos/cubo.html`. Los valores que se ajustan a ojo (3D, animación e interfaz) viven en `src/config/controles.ts`; los colores de interfaz y la tipografía, en `src/styles/tokens.css`. Si este archivo y el código no coinciden, avisar.

## Color

Sale del cubo: metal claro sobre un espacio oscuro, con un núcleo encendido.

| Token | Hex | Rol | Contraste sobre `fondo` |
|---|---|---|---|
| `fondo` | `#07090a` | Fondo y niebla de la escena 3D | — |
| `piso` | `#050607` | Piso que recibe la sombra del cubo | — |
| `texto` | `#e9eeed` | Titulares y texto principal | 17,0 |
| `texto-2` | `#8d9997` | Etiquetas, bajadas y pie | 6,8 |
| `acento` | `#36dcc0` | Núcleo del cubo, palabra destacada del titular, botón y foco del teclado | 11,5 |
| `metal` | `#d5dedd` | Piezas exteriores del cubo | — |

- Un solo uso fuerte del `acento` por pantalla, además del núcleo del cubo.
- Texto del botón: `#04110e` sobre `acento`, contraste 11,1.
- Sin degradados de color, sin vidrio, sin neón en la interfaz. La profundidad la dan la luz, la sombra y la niebla. La única luz que brilla es la nebulosa `acento` adentro del cubo.

## Tipografía

| Uso | Familia | Tamaño |
|---|---|---|
| Titulares | Funnel Display, 500 | h2 38 a 96 px, interlineado 0,98, espaciado −3,5 % |
| Palabra destacada | Instrument Serif itálica, en `acento` | Mismo tamaño que el titular. Una por titular |
| Texto, botones y etiquetas | Funnel Sans, 400 y 500 | Texto 17 a 20 px · etiquetas 13 px |

- **Por qué:** Funnel Display tiene curvas y uniones con carácter, sin caer en lo geométrico de siempre. El contraste con una serif itálica le da tono editorial y evita el look “landing tech”.
- **Licencia:** OFL-1.1 las tres. Se alojan en el sitio con Fontsource.

## Grilla y espacio

- 12 columnas en computadora, 4 en celular. Margen lateral de 16 a 48 px.
- **Computadora:** texto en las columnas 1 a 6, cubo centrado en las columnas 7 a 12. Nunca se superponen. Excepción: en S02 el texto va al centro (columnas 4 a 9) y el cubo abierto lo rodea.
- **Celular:** cubo en la mitad de arriba, texto abajo.
- Radio 0 en la interfaz. Las piezas del cubo tienen bisel (ver Escena 3D).

## Componentes

| Componente | Reglas |
|---|---|
| Botón principal | `acento`, 52 px de alto, sin radio. Al pasar el cursor, la flecha avanza 6 px en 200 ms. Uno por pantalla |
| Enlace | Subrayado de 1 px que se dibuja de izquierda a derecha en 250 ms |
| Etiqueta | Funnel Sans 13 px, `texto-2`, en oración (no mayúsculas) |
| Menú | Fijo arriba: nombre a la izquierda, Proyectos y Contacto a la derecha |
| Control de movimiento | Fijo abajo a la derecha: “Pausar movimiento” / “Reanudar movimiento”. Siempre visible |
| Foco del teclado | Contorno de 2 px en `acento`, separado 4 px |

## Escena 3D

- **Piezas:** cubos con bisel de 14 % del lado. 13 × 13 × 13 en computadora, 9 × 9 × 9 en celular. Metal: metalicidad 0,75, rugosidad 0,28, con marcas de cepillado y una variación mínima de tono entre piezas. En computadora, una capa de barniz suave encima (material físico).
- **Núcleo:** las piezas de adentro mezclan `metal` con `acento` según la distancia al centro. Una luz `acento` sale del centro y crece cuando el cubo se abre.
- **Luz:** principal cálida desde arriba a la izquierda, con sombra suave sobre el piso. Contraluz frío desde atrás a la derecha. Reflejos de un estudio oscuro con cuatro paneles de luz: definen el bisel.
- **Nebulosa:** nubes de luz `acento` en el centro del cubo, de un solo color, que se mueven muy despacio. Tenue armado y en S02; brillante en S03, detrás de la miniatura. Sin posproceso.
- **Cursor:** sobre el cubo armado, las piezas a menos de 1,1 unidades del cursor salen hasta 0,3 y crecen hasta 25 %.
- **Respiración:** cada pieza cambia de tamaño entre 55 % y 100 % siguiendo una onda que sale del centro (ciclo de unos 3 s). El cubo entero se expande y contrae un 3,5 % (ciclo de unos 5 s).
- **Arrastre:** gira con inercia. Inclinación máxima de ±63° en vertical. Sin arrastre, gira solo y muy lento.
- **Apertura:** las piezas exteriores se alejan del centro entre 1,75 y 2,5 veces su distancia (valor del prototipo aprobado, 2026-12-18) y giran un poco. Las de adentro se achican hasta desaparecer. Se abre al llegar a S02 y rodea el texto con 64 px de aire; en S03 viaja hasta la miniatura (16:9), que aparece en el centro, de frente a la cámara.

## Movimiento

- **Carácter:** orgánico en el cubo (respira), preciso en la interfaz (entra y frena).
- **Curva de interfaz:** `cubic-bezier(.16, 1, .3, 1)`. Microinteracciones de 150 a 250 ms. Entradas de texto de 600 a 900 ms, de abajo hacia arriba 24 px con opacidad.
- **Apertura y viaje del cubo:** los maneja el scroll, no el tiempo, con scrub de 1,6 s y curva `sine.inOut`. Ida y vuelta sin saltos.
- **Pausa:** el control detiene la respiración y el giro automático. El cubo queda armado y quieto, pero se sigue abriendo con el scroll.
- **Movimiento reducido:** sin respiración, giro automático ni reacción al cursor. El cubo no se abre: se funde al llegar a S02 y en S03 aparece la miniatura con un fundido.
- **Sin WebGL:** una imagen del cubo (A02) en el mismo lugar, con todo el texto.
