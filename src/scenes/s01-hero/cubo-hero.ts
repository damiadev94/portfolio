/**
 * S01: el cubo respira, gira solo y se puede arrastrar.
 * Quieto (pausa o movimiento reducido): armado, sin respirar ni girar solo.
 * El arrastre sigue respondiendo y solo se dibuja mientras alguien lo mueve.
 */
import { Cubo } from '../../escena/cubo';
import { cubo } from '../../config/controles';
import { Escena, type Zona } from '../../escena/escena';
import { alCambiarMovimiento, estaQuieto } from '../../lib/movimiento';

const { piezas, arrastre, entrada } = cubo;
/** Mismo corte que la grilla de 12 columnas en tokens.css. */
const CONSULTA_COMPUTADORA = '(min-width: 1024px)';
const MS_POR_CUADRO = 16;
const DT_MAXIMO_MS = 40;
/** Debajo de esta velocidad, en radianes por cuadro, la inercia se da por terminada. */
const VELOCIDAD_MINIMA = 0.00002;

// controles.ts usa grados y segundos; acá se pasa a radianes por cuadro de 16 ms.
const RADIANES = Math.PI / 180;
const INCLINACION_INICIAL = arrastre.inclinacionInicial * RADIANES;
const ROTACION_INICIAL = arrastre.rotacionInicial * RADIANES;
const INCLINACION_MAXIMA = arrastre.inclinacionMax * RADIANES;
const GIRO_SOLO = ((arrastre.giroSolo * RADIANES) / 1000) * MS_POR_CUADRO;
const SENSIBILIDAD = arrastre.sensibilidad * RADIANES;
const MOUSE_X = arrastre.mouse.x * RADIANES;
const MOUSE_Y = arrastre.mouse.y * RADIANES;
const DURACION_ENTRADA_MS = entrada.duration * 1000;

function marcarSinWebgl(motivo: unknown): void {
  document.documentElement.dataset.webgl = 'no';
  console.error('El cubo no puede dibujarse: se muestra la imagen A02', motivo);
}

/** Zona del cubo en el canvas fijo, medida con la página arriba de todo. */
function medirZona(lugar: HTMLElement): Zona {
  const rect = lugar.getBoundingClientRect();
  return { x: rect.left, y: rect.top + window.scrollY, ancho: rect.width, alto: rect.height };
}

/** Devuelve la función que suelta todo. */
export function iniciarCuboHero(): () => void {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-cubo]');
  const lugar = document.querySelector<HTMLElement>('[data-lugar-cubo]');
  if (!canvas || !lugar) {
    marcarSinWebgl(new Error('Falta [data-cubo] o [data-lugar-cubo] en la página'));
    return () => {};
  }
  if (document.documentElement.dataset.webgl === 'no') return () => {};

  const esComputadora = window.matchMedia(CONSULTA_COMPUTADORA).matches;
  let escena: Escena;
  let cubo: Cubo;
  try {
    escena = new Escena(canvas);
    cubo = new Cubo(
      esComputadora ? piezas.cantidad.computadora : piezas.cantidad.celular,
      esComputadora ? piezas.segmentosBisel.computadora : piezas.segmentosBisel.celular,
    );
    escena.agregar(cubo.grupo);
  } catch (error) {
    marcarSinWebgl(error);
    return () => {};
  }

  // La entrada se ve una vez por visita, igual que la del texto.
  const conEntrada = document.documentElement.dataset.entrada !== undefined && !estaQuieto();
  let inicioEntrada = -1;
  let segundos = 0;
  let inclinacion = INCLINACION_INICIAL;
  let rotacion = ROTACION_INICIAL;
  let velocidadInclinacion = 0;
  let velocidadRotacion = estaQuieto() ? 0 : GIRO_SOLO;
  let mouseX = 0;
  let mouseY = 0;
  let objetivoMouseX = 0;
  let objetivoMouseY = 0;
  let puntero: { id: number; x: number; y: number; esTactil: boolean } | null = null;
  let pendienteX = 0;
  let pendienteY = 0;
  let cuadro = 0;
  let anterior = 0;

  const encuadrar = (): void => {
    escena.encuadrar(canvas.clientWidth, canvas.clientHeight, medirZona(lugar));
    pedirCuadro();
  };

  const avanzar = (dtMs: number, quieto: boolean): void => {
    const pasos = dtMs / MS_POR_CUADRO;
    if (!quieto) segundos += dtMs / 1000;

    if (puntero) {
      // Gira lo arrastrado y guarda la velocidad para la inercia al soltar.
      const giroX = pendienteX * SENSIBILIDAD;
      const giroY = pendienteY * SENSIBILIDAD;
      rotacion += giroX;
      inclinacion += giroY;
      velocidadRotacion = pasos > 0 ? giroX / pasos : 0;
      velocidadInclinacion = pasos > 0 ? giroY / pasos : 0;
      pendienteX = 0;
      pendienteY = 0;
    } else {
      const objetivo = quieto ? 0 : GIRO_SOLO;
      velocidadInclinacion *= arrastre.inercia ** pasos;
      velocidadRotacion = quieto
        ? velocidadRotacion * arrastre.inercia ** pasos
        : velocidadRotacion + (objetivo - velocidadRotacion) * Math.min(1, arrastre.retornoGiroSolo * pasos);
      rotacion += velocidadRotacion * pasos;
      inclinacion += velocidadInclinacion * pasos;
    }
    inclinacion = Math.max(-INCLINACION_MAXIMA, Math.min(INCLINACION_MAXIMA, inclinacion));

    // Quieto, la inclinación del mouse queda donde estaba.
    if (!quieto) {
      const suavizado = Math.min(1, arrastre.mouse.suavizado * pasos);
      mouseX += (objetivoMouseX - mouseX) * suavizado;
      mouseY += (objetivoMouseY - mouseY) * suavizado;
    }
    cubo.grupo.rotation.set(
      inclinacion + mouseY * MOUSE_Y,
      rotacion + mouseX * MOUSE_X,
      0,
    );
  };

  const progresoEntrada = (ahora: number): number => {
    if (!conEntrada) return 1;
    if (inicioEntrada < 0) inicioEntrada = ahora;
    return Math.min(1, (ahora - inicioEntrada) / DURACION_ENTRADA_MS);
  };

  const dibujarCuadro = (ahora: number): void => {
    cuadro = 0;
    const dtMs = anterior > 0 ? Math.min(DT_MAXIMO_MS, ahora - anterior) : MS_POR_CUADRO;
    anterior = ahora;
    const quieto = estaQuieto();

    avanzar(dtMs, quieto);
    const progreso = quieto ? 1 : progresoEntrada(ahora);
    cubo.actualizar(segundos, progreso);
    escena.dibujar();

    const conInercia =
      Math.abs(velocidadRotacion) > VELOCIDAD_MINIMA ||
      Math.abs(velocidadInclinacion) > VELOCIDAD_MINIMA;
    const sigue = !quieto || puntero !== null || conInercia;
    if (sigue && !document.hidden) cuadro = requestAnimationFrame(dibujarCuadro);
    else anterior = 0;
  };

  function pedirCuadro(): void {
    if (cuadro === 0 && !document.hidden) cuadro = requestAnimationFrame(dibujarCuadro);
  }

  const alApretar = (evento: PointerEvent): void => {
    if (!evento.isPrimary) return;
    puntero = {
      id: evento.pointerId,
      x: evento.clientX,
      y: evento.clientY,
      esTactil: evento.pointerType === 'touch',
    };
    canvas.setPointerCapture(evento.pointerId);
    pedirCuadro();
  };

  const alMover = (evento: PointerEvent): void => {
    if (evento.pointerType === 'mouse') {
      objetivoMouseX = (evento.clientX / window.innerWidth) * 2 - 1;
      objetivoMouseY = (evento.clientY / window.innerHeight) * 2 - 1;
      if (!estaQuieto()) pedirCuadro();
    }
    if (!puntero || evento.pointerId !== puntero.id) return;
    pendienteX += evento.clientX - puntero.x;
    // Con el dedo solo cuenta lo horizontal: lo vertical es scroll.
    if (!puntero.esTactil) pendienteY += evento.clientY - puntero.y;
    puntero.x = evento.clientX;
    puntero.y = evento.clientY;
    pedirCuadro();
  };

  const alSoltar = (evento: PointerEvent): void => {
    if (!puntero || evento.pointerId !== puntero.id) return;
    puntero = null;
    pedirCuadro();
  };

  const alCambiarVisibilidad = (): void => {
    if (document.hidden) {
      cancelAnimationFrame(cuadro);
      cuadro = 0;
      anterior = 0;
    } else {
      pedirCuadro();
    }
  };

  const alPerderContexto = (evento: Event): void => {
    evento.preventDefault();
    cancelAnimationFrame(cuadro);
    cuadro = 0;
    marcarSinWebgl(new Error('Se perdió el contexto WebGL'));
  };

  const observadorTamano = new ResizeObserver(encuadrar);
  observadorTamano.observe(canvas);
  observadorTamano.observe(lugar);
  // El lugar del cubo depende del alto del texto: se mide de nuevo con las fuentes cargadas.
  document.fonts.ready.then(encuadrar, (error: unknown) => {
    console.warn('No se pudo esperar la carga de las fuentes', error);
  });

  canvas.addEventListener('pointerdown', alApretar);
  window.addEventListener('pointermove', alMover);
  window.addEventListener('pointerup', alSoltar);
  window.addEventListener('pointercancel', alSoltar);
  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  canvas.addEventListener('webglcontextlost', alPerderContexto);
  const dejarDeEscucharMovimiento = alCambiarMovimiento(() => {
    anterior = 0;
    pedirCuadro();
  });

  encuadrar();

  return () => {
    cancelAnimationFrame(cuadro);
    observadorTamano.disconnect();
    canvas.removeEventListener('pointerdown', alApretar);
    window.removeEventListener('pointermove', alMover);
    window.removeEventListener('pointerup', alSoltar);
    window.removeEventListener('pointercancel', alSoltar);
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    canvas.removeEventListener('webglcontextlost', alPerderContexto);
    dejarDeEscucharMovimiento();
    cubo.soltar();
    escena.soltar();
  };
}
