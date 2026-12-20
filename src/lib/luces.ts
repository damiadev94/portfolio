/**
 * Luces de S02: cuánto está encendida la franja de cada idea, de 0 a 1.
 * Las escribe revelar.ts (cada idea, al aparecer con el scroll, enciende la suya) y las lee el
 * cubo en cada cuadro. Sin GSAP: el cubo no tiene que cargarlo.
 */
export const luces: { valor: number }[] = [{ valor: 0 }, { valor: 0 }, { valor: 0 }];

/** Todas encendidas o apagadas de una vez: quieto no hay línea de tiempo que las mueva. */
export function fijarLuces(valor: number): void {
  for (const luz of luces) luz.valor = valor;
}
