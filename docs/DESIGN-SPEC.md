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
- Sin degradados de color, sin vidrio, sin neón. La profundidad la dan la luz, la sombra y la niebla.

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
- **Computadora:** texto en las columnas 1 a 6, cubo centrado en las columnas 7 a 12. Nunca se superponen.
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

- **Piezas:** cubos con bisel de 14 % del lado. 13 × 13 × 13 en computadora, 9 × 9 × 9 en celular. Metal: metalicidad 0,75, rugosidad 0,28.
- **Núcleo:** las piezas de adentro mezclan `metal` con `acento` según la distancia al centro. Una luz `acento` sale del centro y crece cuando el cubo se abre.
- **Luz:** principal cálida desde arriba a la izquierda, con sombra suave sobre el piso. Reflejos de un entorno de estudio, suaves.
- **Respiración:** cada pieza cambia de tamaño entre 55 % y 100 % siguiendo una onda que sale del centro (ciclo de unos 3 s). El cubo entero se expande y contrae un 3,5 % (ciclo de unos 5 s).
- **Arrastre:** gira con inercia. Inclinación máxima de ±63° en vertical. Sin arrastre, gira solo y muy lento.
- **Apertura:** las piezas exteriores se alejan del centro entre 1,75 y 2,5 veces su distancia (valor del prototipo aprobado, 2026-12-18) y giran un poco. Las de adentro se achican hasta desaparecer. La miniatura (16:9) aparece en el centro, de frente a la cámara.

## Movimiento

- **Carácter:** orgánico en el cubo (respira), preciso en la interfaz (entra y frena).
- **Curva de interfaz:** `cubic-bezier(.16, 1, .3, 1)`. Microinteracciones de 150 a 250 ms. Entradas de texto de 600 a 900 ms, de abajo hacia arriba 24 px con opacidad.
- **Apertura del cubo:** la maneja el scroll, no el tiempo. Ida y vuelta sin saltos.
- **Pausa:** el control detiene la respiración y el giro automático. El cubo queda armado y quieto, pero se sigue abriendo con el scroll.
- **Movimiento reducido:** sin respiración ni giro automático. La apertura pasa a un fundido entre el cubo armado y la miniatura.
- **Sin WebGL:** una imagen del cubo (A02) en el mismo lugar, con todo el texto.
