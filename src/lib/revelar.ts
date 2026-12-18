/**
 * Texto que entra al llegar a pantalla, de a un punto (S02 y S03).
 * Marca cada [data-revela] con .revelado; el CSS de base.css hace la transición.
 * Los que llegan juntos entran escalonados. Sin JS o quieto, todo está visible desde el principio.
 */
import { ui } from '../config/controles';

/** Devuelve la función que deja de observar. */
export function revelarAlLlegar(): () => void {
  const elementos = document.querySelectorAll<HTMLElement>('[data-revela]');
  if (elementos.length === 0) return () => {};

  const observador = new IntersectionObserver(
    (entradas) => {
      let orden = 0;
      for (const entrada of entradas) {
        if (!entrada.isIntersecting) continue;
        const elemento = entrada.target as HTMLElement;
        elemento.style.setProperty('--orden-revela', String(orden));
        elemento.classList.add('revelado');
        observador.unobserve(elemento);
        orden++;
      }
    },
    { threshold: ui.revelar.umbral },
  );
  for (const elemento of elementos) observador.observe(elemento);
  // Recién ahora se esconde lo que falta entrar: sin este script, el texto se ve igual.
  document.documentElement.dataset.revelar = 'si';

  return () => {
    observador.disconnect();
    delete document.documentElement.dataset.revelar;
  };
}
