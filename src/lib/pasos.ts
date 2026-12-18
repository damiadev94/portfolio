/**
 * Cuenta compartida entre el texto que entra de a una línea (revelar.ts) y el cubo que se arma
 * de a una capa (cubo.ts). Sin GSAP: el cubo la usa en cada cuadro y no tiene que cargarlo.
 */
import { ui } from '../config/controles';

/**
 * Progreso de la línea `orden` de `cantidad`, con el tramo total de 0 a 1.
 * Cada línea dura 1 y la siguiente arranca a 1 − solapamiento: igual que la línea de tiempo.
 */
export function progresoLinea(total: number, orden: number, cantidad: number): number {
  const avance = 1 - ui.revelar.solapamiento;
  const largo = (cantidad - 1) * avance + 1;
  return Math.min(1, Math.max(0, total * largo - orden * avance));
}
