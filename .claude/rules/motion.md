---
paths:
  - "src/**/*.{ts,css,astro}"
---

# Reglas de movimiento

## Siempre

- Leé la escena en `docs/SCENES.md` antes de tocar su código. Si no coinciden, frená y preguntá.
- Animá `transform`, `opacity`, `clip-path` o canvas. Nunca ancho, alto ni posición.
- Frená el loop del canvas cuando la escena no se ve, la pestaña está oculta o el movimiento está pausado.
- Limitá `devicePixelRatio` a 1.5.
- Recalculá al cambiar el tamaño y cuando cargan las tipografías.
- Al desmontar, soltá timelines, triggers y escuchas.

## Personas

- `prefers-reduced-motion`: cubo armado y quieto, sin respiración ni giro automático. La apertura pasa a un fundido entre el cubo y la miniatura.
- El control “Pausar movimiento” detiene la respiración, el giro automático y los videos. El scroll sigue abriendo el cubo. Se recuerda entre páginas.
- Nada esencial depende de pasar el cursor. En el celular, arrastrar en horizontal gira el cubo y el scroll vertical queda libre (`touch-action: pan-y`).
- No bloquees ni secuestres el scroll. Sin smooth scroll propio. Anclas, teclado y botón Atrás tienen que funcionar.
- Si WebGL no está o falla, se muestra A02 en el lugar del cubo, con todo el texto.

## Solo de este proyecto

- Una sola malla instanciada para todas las piezas. Actualizá matrices, no crees objetos por cuadro.
- Valores de respiración, apertura, luz, material, duraciones y curvas solo desde `src/config/controles.ts`. Nada de números sueltos en el código ni en el CSS.
- La apertura la maneja el scroll (GSAP ScrollTrigger y un suavizado sin rebote en `recorrido.ts`), no un temporizador. Tiene que ir y volver sin saltos.
- Curva de interfaz `cubic-bezier(.16, 1, .3, 1)`. El cubo respira con seno, nunca rebota.
- Metas: 60 cuadros por segundo en computadora, 30 o más en un celular de gama media. Si no llega, bajá la cantidad de piezas o la sombra, no la idea.
- El video V01 se carga recién cerca de S03 y se pausa fuera de pantalla.
