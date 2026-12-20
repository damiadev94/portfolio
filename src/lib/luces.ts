/**
 * Luces del cubo atadas al texto, de 0 a 1.
 * - `luces`: la franja de cada idea de S02 ([data-enciende]). Se apaga cuando el texto se va.
 * - `capas`: la capa de cada paso de S04 ([data-capa]). Se abre con su paso y queda abierta.
 * Las escribe revelar.ts (con el scroll) y las lee el cubo en cada cuadro. Sin GSAP: el cubo no
 * tiene que cargarlo.
 */
export const luces: { valor: number }[] = [{ valor: 0 }, { valor: 0 }, { valor: 0 }];

export const capas: { valor: number }[] = [{ valor: 0 }, { valor: 0 }, { valor: 0 }, { valor: 0 }, { valor: 0 }];

/** Todas encendidas o apagadas de una vez: quieto no hay línea de tiempo que las mueva. */
export function fijarLuces(valor: number): void {
  for (const luz of luces) luz.valor = valor;
  for (const capa of capas) capa.valor = valor;
}
