# Auditoría del portfolio · 2026-12-19

**Base:** grabación de pantalla de 45 s (localhost:4321, 1920 × 1080) contra `SCENES.md`, `DESIGN-SPEC.md` y `CREATIVE-DIRECTION.md`. Vi cuadros sueltos, no el código ni la fluidez real. Stills de referencia en esta carpeta (`t1s.jpg` = segundo 1, etc.).

---

## Diagnóstico en una línea

El cubo está muy bien logrado como objeto, pero **el ritmo está invertido**: la escena de calma (S02) es la más agitada y el pico (S03) es la más plana. El recorrido se siente como 5 estados sueltos del cubo, no como una historia que avanza.

---

## Prioridad 1 · Rompen la idea

### 1. S03 no cuenta "el cubo se abre y adentro hay un proyecto"
`t21s.jpg` · La miniatura aparece como una tarjeta plana a la derecha y las piezas quedan dispersas en los bordes. No hay relación física entre piezas y miniatura: parece una card con partículas de fondo.

**Mejora (la más importante del sitio):** que las piezas **formen** la miniatura. Cada pieza muestra en su cara frontal su porción del video V01 (UV por instancia, atributo `aOffset` en la malla instanciada). Al scrollear, el cubo se aplana en una pared de 16 × 9 piezas que gira de frente, y la imagen se arma pieza por pieza. Al seguir bajando, las piezas se juntan y la imagen queda limpia. Es literal la frase del sitio y nadie más lo tiene. Una sola llamada de dibujo, se mantiene el presupuesto.

### 2. S02 es el momento más ruidoso y debería ser calma
`t9s.jpg` · Las piezas en anillo alrededor del texto compiten con la lectura y **tapan la etiqueta "Enfoque"** (viola la regla 3 de la dirección: nunca tapar texto). Además el texto centrado de varias líneas se lee mal.

**Mejora:** en S02 el cubo vuelve a estar entero, chico y a la derecha, respirando lento. Texto en columnas 1–6, alineado a la izquierda como el resto. La calma es lo que hace que S03 pegue.

### 3. Zona muerta entre S02 y S03
`t16s.jpg` · Medio viewport vacío con piezas en diagonal y el titular de Caudal cortado abajo. Se siente como un hueco, no como una transición.

**Mejora:** fijar (`pin`) S03 mientras dura la apertura y arrancarla cuando el titular ya está en pantalla. Achicar el espacio entre secciones; que el cambio de estado del cubo ocurra **con** el texto en pantalla, no entre textos.

---

## Prioridad 2 · Bajan la calidad percibida

### 4. Cursor cuadrado blanco tapa texto
`t1s.jpg` · El cuadrado tapa "por" en el botón de WhatsApp y la etiqueta "Ver" tapa el texto de la miniatura. En un botón, el cursor nunca puede tapar la palabra.

**Mejora:** cursor con `mix-blend-mode: difference` o que se agrande y se vuelva contorno sobre elementos clicables. O sacarlo: no está en el spec y no suma a la idea.

### 5. Grilla de fondo sin sistema
`t9s.jpg`, `t30s.jpg` · Aparecen recuadros de grilla sueltos (detrás del texto de S02, flotando en el medio de S04) que no se alinean con nada. Se leen como un error.

**Mejora:** o una grilla de 12 columnas real, alineada al layout, que se revela apenas con el cursor, o nada. Recomiendo nada: el cubo ya es la "grilla" del sitio.

### 6. El núcleo brilla demasiado
`t1s.jpg` · El bloom del acento convierte las piezas en algo cercano al neón, y el spec dice "sin neón". El metal se lee como yeso blanco.

**Mejora:** bajar la intensidad del bloom ~40 % y subir el contraste del metal (más rugosidad en las caras, reflejo de entorno más marcado en los biseles). El acento tiene que verse como luz que sale de adentro, no como pintura.

### 7. S04: los pasos casi no se leen
`t30s.jpg` · Los pasos entran con opacidad muy baja y el quinto queda en el borde inferior pegado a "Pausar movimiento". La idea de "una capa por paso" no se percibe: las piezas llegan en bloque desde arriba a la derecha.

**Mejora:** fijar S04 y que cada paso active **una capa visible** (las 5 capas con el número del paso al costado, como un corte). El paso activo en `texto`, los demás en `texto-2`.

### 8. Falta el menú y el control de pausa es casi invisible
El spec pide menú fijo (nombre + Proyectos + Contacto). No aparece. "Pausar movimiento" está abajo a la izquierda, muy chico y con poco contraste (el spec dice abajo a la derecha).

---

## Prioridad 3 · Pulido

- **Hero:** no hay indicio de scroll ni de que el cubo se puede arrastrar. Un texto chico "Arrastrá el cubo" que se va al primer arrastre.
- **Hero:** la etiqueta superior tiene muy poco contraste y tamaño; sube a 14 px en `texto-2`.
- **Profundidad:** el piso con sombra del spec no se ve. Una sombra de contacto suave debajo del cubo lo ancla y da escala.
- **Transiciones del cubo:** todas usan la misma explosión hacia afuera. Variar: S02 compacta, S03 aplana en pared, S04 apila por capas, S05 cierra. Cada estado tiene que significar algo.
- **S05:** el pie queda debajo del cubo y cerca del borde. Separarlo.

---

## Scroll-telling: propuesta de recorrido

| Escena | Cubo | Por qué |
|---|---|---|
| S01 Hero | Entero, respira, se arrastra | Asombro |
| S02 Enfoque | Se compacta y va a la derecha, respira lento | Calma, prepara el pico |
| S03 Proyectos (fijada) | Se aplana en pared → la imagen de Caudal se arma en las piezas → se limpia | Pico: el proyecto sale **de** las piezas |
| S04 Proceso (fijada) | Se reconstruye en 5 capas, una por paso | La metodología en literal |
| S05 Contacto | Entero, núcleo encendido | Cierre |

---

## Qué no pude ver

- Fluidez real, carga inicial, celular, Safari, movimiento reducido y versión sin WebGL.
- El código: está en la PC de Damian.
