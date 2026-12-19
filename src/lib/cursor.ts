/**
 * Cursor propio: un cuadrado como una pieza del cubo. Solo con mouse y con movimiento:
 * en pausa, con movimiento reducido o con el dedo queda el cursor del sistema.
 * Estados (data-estado): normal, enlace (enlaces, botones y el cubo clicable), arrastre (el cubo)
 * y ver (la miniatura de S03, con la palabra "Ver"). El canvas avisa su estado en data-cursor.
 * Solo anima transform y opacity.
 */
import { ui } from '../config/controles';
import { alCambiarMovimiento, estaQuieto } from './movimiento';

const CONSULTA_CURSOR = '(hover: hover) and (pointer: fine)';
/** Debajo de esta distancia, en píxeles, el cursor ya llegó y el loop frena. */
const LLEGO_PX = 0.1;
const MS_POR_CUADRO = 16;

type Estado = 'normal' | 'enlace' | 'arrastre' | 'ver';

function estadoDe(objetivo: EventTarget | null): Estado {
  if (!(objetivo instanceof Element)) return 'normal';
  if (objetivo.closest('a, button, [role="button"], label, summary')) return 'enlace';
  if (objetivo instanceof HTMLCanvasElement) {
    const valor = objetivo.dataset.cursor;
    if (valor === 'ver' || valor === 'enlace' || valor === 'arrastre') return valor;
  }
  return 'normal';
}

export function iniciarCursor(): () => void {
  const elemento = document.querySelector<HTMLElement>('[data-cursor-propio]');
  if (!elemento || !window.matchMedia(CONSULTA_CURSOR).matches) return () => {};
  const raiz = document.documentElement;

  let x = 0;
  let y = 0;
  let objetivoX = 0;
  let objetivoY = 0;
  let visto = false;
  let debajo: EventTarget | null = null;
  let cuadro = 0;
  let anterior = 0;

  const activo = (): boolean => !estaQuieto();
  const aplicarActivo = (): void => {
    if (activo()) raiz.dataset.cursor = 'propio';
    else delete raiz.dataset.cursor;
  };

  const ubicar = (): void => {
    elemento.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  const seguir = (ahora: number): void => {
    cuadro = 0;
    const pasos = anterior > 0 ? Math.min(3, (ahora - anterior) / MS_POR_CUADRO) : 1;
    anterior = ahora;
    const t = Math.min(1, ui.cursor.seguimiento * pasos);
    x += (objetivoX - x) * t;
    y += (objetivoY - y) * t;
    ubicar();
    // Se lee acá y no al mover: el canvas actualiza su estado en el mismo evento, después.
    const estado = estadoDe(debajo);
    if (elemento.dataset.estado !== estado) elemento.dataset.estado = estado;
    if (Math.abs(objetivoX - x) > LLEGO_PX || Math.abs(objetivoY - y) > LLEGO_PX) {
      cuadro = requestAnimationFrame(seguir);
    } else {
      anterior = 0;
    }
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
      ubicar();
      elemento.dataset.visible = 'si';
    }
    debajo = evento.target;
    if (cuadro === 0) cuadro = requestAnimationFrame(seguir);
  };

  const alApretar = (): void => {
    elemento.dataset.apretado = 'si';
  };
  const alSoltar = (): void => {
    delete elemento.dataset.apretado;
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
  document.addEventListener('pointerout', alSalir);

  return () => {
    cancelAnimationFrame(cuadro);
    dejarDeEscuchar();
    window.removeEventListener('pointermove', alMover);
    window.removeEventListener('pointerdown', alApretar);
    window.removeEventListener('pointerup', alSoltar);
    document.removeEventListener('pointerout', alSalir);
    delete raiz.dataset.cursor;
  };
}
