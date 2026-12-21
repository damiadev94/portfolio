/**
 * Cursor propio: un cuadrado como una pieza del cubo. Solo con mouse y con movimiento:
 * en pausa, con movimiento reducido o con el dedo queda el cursor del sistema.
 * Estados (data-estado): normal, enlace (enlaces, botones y el cubo clicable), arrastre (el cubo)
 * y ver (la miniatura de S03, con la palabra "Ver"). El canvas avisa su estado en data-cursor.
 * Fuera del estado normal la pieza se abre en 4 esquinas: sobre un enlace o botón enmarcan el
 * elemento; sobre el canvas, que no tiene caja propia, un cuadrado alrededor del puntero.
 * Solo anima transform y opacity.
 */
import { ui } from '../config/controles';
import { alCambiarMovimiento, estaQuieto } from './movimiento';

const CONSULTA_CURSOR = '(hover: hover) and (pointer: fine)';
const SELECTOR_ENLACE = 'a, button, [role="button"], label, summary';
/** Debajo de esta distancia, en píxeles, el cursor ya llegó y el loop frena. */
const LLEGO_PX = 0.1;
const MS_POR_CUADRO = 16;
/** Orden de las esquinas: arriba izquierda, arriba derecha, abajo izquierda, abajo derecha. */
const LADOS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

type Estado = 'normal' | 'enlace' | 'arrastre' | 'ver';

interface Objetivo {
  estado: Estado;
  /** El enlace o botón a enmarcar. Null sobre el canvas o en estado normal. */
  marco: Element | null;
}

function objetivoDe(debajo: EventTarget | null): Objetivo {
  if (!(debajo instanceof Element)) return { estado: 'normal', marco: null };
  const enlace = debajo.closest(SELECTOR_ENLACE);
  if (enlace) return { estado: 'enlace', marco: enlace };
  if (debajo instanceof HTMLCanvasElement) {
    const valor = debajo.dataset.cursor;
    if (valor === 'ver' || valor === 'enlace' || valor === 'arrastre') return { estado: valor, marco: null };
  }
  return { estado: 'normal', marco: null };
}

function medidaDe(estado: Estado): number {
  if (estado === 'enlace') return ui.cursor.tamanoEnlace;
  if (estado === 'arrastre') return ui.cursor.tamanoArrastre;
  if (estado === 'ver') return ui.cursor.tamanoVer;
  return ui.cursor.tamano;
}

export function iniciarCursor(): () => void {
  const elemento = document.querySelector<HTMLElement>('[data-cursor-propio]');
  if (!elemento || !window.matchMedia(CONSULTA_CURSOR).matches) return () => {};
  const pieza = elemento.querySelector<HTMLElement>('[data-pieza]');
  const esquinas = Array.from(elemento.querySelectorAll<HTMLElement>('[data-esquina]'));
  if (!pieza || esquinas.length !== LADOS.length) return () => {};
  const raiz = document.documentElement;
  const { esquinas: ajuste } = ui.cursor;

  let x = 0;
  let y = 0;
  let objetivoX = 0;
  let objetivoY = 0;
  const esquinaX = [0, 0, 0, 0];
  const esquinaY = [0, 0, 0, 0];
  let visto = false;
  let apretado = false;
  let debajo: EventTarget | null = null;
  let cuadro = 0;
  let anterior = 0;

  const activo = (): boolean => !estaQuieto();
  const aplicarActivo = (): void => {
    if (activo()) raiz.dataset.cursor = 'propio';
    else delete raiz.dataset.cursor;
  };

  const ubicar = (): void => {
    pieza.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    esquinas.forEach((esquina, indice) => {
      esquina.style.transform = `translate3d(${esquinaX[indice]}px, ${esquinaY[indice]}px, 0)`;
    });
  };

  /** Dónde van las esquinas: alrededor del elemento o, si no hay uno que entre, del puntero. */
  const destinos = (estado: Estado, marco: Element | null): { xs: number[]; ys: number[] } => {
    const margen = apretado ? ajuste.apretado : ajuste.margen;
    if (marco) {
      const caja = marco.getBoundingClientRect();
      if (caja.width > 0 && caja.width <= ajuste.maximo && caja.height <= ajuste.maximo) {
        const corrimientoX = (objetivoX - (caja.left + caja.width / 2)) * ajuste.atraccion;
        const corrimientoY = (objetivoY - (caja.top + caja.height / 2)) * ajuste.atraccion;
        const medioX = caja.width / 2 + margen;
        const medioY = caja.height / 2 + margen;
        const centroX = caja.left + caja.width / 2 + corrimientoX;
        const centroY = caja.top + caja.height / 2 + corrimientoY;
        return {
          xs: LADOS.map(([ladoX]) => centroX + ladoX * medioX),
          ys: LADOS.map(([, ladoY]) => centroY + ladoY * medioY),
        };
      }
    }
    const medio = (medidaDe(estado) / 2) * (apretado ? 0.7 : 1);
    return {
      xs: LADOS.map(([ladoX]) => x + ladoX * medio),
      ys: LADOS.map(([, ladoY]) => y + ladoY * medio),
    };
  };

  const seguir = (ahora: number): void => {
    cuadro = 0;
    const pasos = anterior > 0 ? Math.min(3, (ahora - anterior) / MS_POR_CUADRO) : 1;
    anterior = ahora;
    const t = Math.min(1, ui.cursor.seguimiento * pasos);
    const tEsquinas = Math.min(1, ajuste.seguimiento * pasos);
    x += (objetivoX - x) * t;
    y += (objetivoY - y) * t;
    // Se lee acá y no al mover: el canvas actualiza su estado en el mismo evento, después.
    const { estado, marco } = objetivoDe(debajo);
    if (elemento.dataset.estado !== estado) elemento.dataset.estado = estado;
    const { xs, ys } = destinos(estado, marco);
    let falta = Math.max(Math.abs(objetivoX - x), Math.abs(objetivoY - y));
    for (let indice = 0; indice < LADOS.length; indice += 1) {
      esquinaX[indice] += (xs[indice] - esquinaX[indice]) * tEsquinas;
      esquinaY[indice] += (ys[indice] - esquinaY[indice]) * tEsquinas;
      falta = Math.max(falta, Math.abs(xs[indice] - esquinaX[indice]), Math.abs(ys[indice] - esquinaY[indice]));
    }
    ubicar();
    if (falta > LLEGO_PX) {
      cuadro = requestAnimationFrame(seguir);
    } else {
      anterior = 0;
    }
  };

  const despertar = (): void => {
    if (cuadro === 0 && visto) cuadro = requestAnimationFrame(seguir);
  };

  const alMover = (evento: PointerEvent): void => {
    if (evento.pointerType !== 'mouse' || !activo()) return;
    objetivoX = evento.clientX;
    objetivoY = evento.clientY;
    if (!visto) {
      // La primera vez aparece donde está el puntero, sin viajar desde la esquina.
      visto = true;
      x = objetivoX;
      y = objetivoY;
      esquinaX.fill(x);
      esquinaY.fill(y);
      ubicar();
      elemento.dataset.visible = 'si';
    }
    debajo = evento.target;
    despertar();
  };

  // Con la página moviéndose bajo un mouse quieto, cambia lo que hay debajo y el marco se corre.
  const alDesplazar = (): void => {
    if (!visto) return;
    debajo = document.elementFromPoint(objetivoX, objetivoY);
    despertar();
  };

  const alApretar = (): void => {
    apretado = true;
    elemento.dataset.apretado = 'si';
    despertar();
  };
  const alSoltar = (): void => {
    apretado = false;
    delete elemento.dataset.apretado;
    despertar();
  };
  const alSalir = (evento: PointerEvent): void => {
    if (evento.relatedTarget !== null) return;
    visto = false;
    delete elemento.dataset.visible;
  };

  aplicarActivo();
  const dejarDeEscuchar = alCambiarMovimiento(() => {
    aplicarActivo();
    if (!activo()) {
      visto = false;
      delete elemento.dataset.visible;
    }
  });
  window.addEventListener('pointermove', alMover, { passive: true });
  window.addEventListener('pointerdown', alApretar);
  window.addEventListener('pointerup', alSoltar);
  window.addEventListener('scroll', alDesplazar, { passive: true });
  document.addEventListener('pointerout', alSalir);

  return () => {
    cancelAnimationFrame(cuadro);
    dejarDeEscuchar();
    window.removeEventListener('pointermove', alMover);
    window.removeEventListener('pointerdown', alApretar);
    window.removeEventListener('pointerup', alSoltar);
    window.removeEventListener('scroll', alDesplazar);
    document.removeEventListener('pointerout', alSalir);
    delete raiz.dataset.cursor;
  };
}
