/**
 * Estado del movimiento, compartido por todas las escenas.
 * El valor inicial lo escribe el script en línea de Base.astro, antes de pintar.
 */
const CLAVE = 'movimiento';
const EVENTO = 'cambio-movimiento';
const consultaReducido = window.matchMedia('(prefers-reduced-motion: reduce)');

export function estaQuieto(): boolean {
  return document.documentElement.dataset.movimiento === 'quieto';
}

/**
 * Movimiento reducido del sistema, sin que la persona lo haya reanudado.
 * Distinto de la pausa: con la pausa el cubo se sigue abriendo; acá la apertura es un fundido.
 */
export function esFundido(): boolean {
  return consultaReducido.matches && estaQuieto();
}

function aplicar(quieto: boolean): void {
  const { dataset } = document.documentElement;
  dataset.movimiento = quieto ? 'quieto' : 'activo';
  // La entrada ya pasó: al reanudar no se repite.
  if (quieto) delete dataset.entrada;
  window.dispatchEvent(new Event(EVENTO));
}

export function cambiarMovimiento(quieto: boolean): void {
  aplicar(quieto);
  try {
    if (quieto) localStorage.setItem(CLAVE, 'pausado');
    // Sin movimiento reducido, "activo" ya es lo normal: no hace falta recordarlo.
    else if (consultaReducido.matches) localStorage.setItem(CLAVE, 'activo');
    else localStorage.removeItem(CLAVE);
  } catch (error) {
    // El navegador puede bloquear el almacenamiento: el control sigue sirviendo en esta página.
    console.warn('No se pudo recordar la preferencia de movimiento', error);
  }
}

/** Avisa cuando cambia. Devuelve la función que deja de escuchar. */
export function alCambiarMovimiento(aviso: (quieto: boolean) => void): () => void {
  const manejar = (): void => aviso(estaQuieto());
  window.addEventListener(EVENTO, manejar);
  return () => window.removeEventListener(EVENTO, manejar);
}

consultaReducido.addEventListener('change', (evento) => aplicar(evento.matches));
