/**
 * Texto de S02 y S03: aparece de a una línea, atado al scroll.
 * Cada escena tiene una línea de tiempo con sus [data-revela] en orden, y el scroll la recorre
 * (scrub): bajando aparecen, subiendo se van. Fundido y un poco de subida, con curva ease-in-out.
 * Quieto (pausa o movimiento reducido), todo queda visible y sin moverse.
 * Se carga con GSAP, después del primer cuadro. Sin JS, el texto se ve desde el principio.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ui } from '../config/controles';
import { alCambiarMovimiento, estaQuieto } from './movimiento';

const { revelar } = ui;
/** Duración de cada línea en la línea de tiempo. El scroll la estira: solo importa la proporción. */
const PASO = 1;

/** Devuelve la función que suelta los triggers y deja el texto visible. */
export function revelarConScroll(): () => void {
  gsap.registerPlugin(ScrollTrigger);
  const elementos = [...document.querySelectorAll<HTMLElement>('[data-revela]')];
  if (elementos.length === 0) return () => {};

  // Agrupa por escena, en el orden del documento.
  const porEscena = new Map<HTMLElement, HTMLElement[]>();
  for (const elemento of elementos) {
    const escena = elemento.closest<HTMLElement>('[data-escena]') ?? elemento;
    const grupo = porEscena.get(escena) ?? [];
    grupo.push(elemento);
    porEscena.set(escena, grupo);
  }

  let lineas: gsap.core.Timeline[] = [];

  const armar = (): void => {
    for (const [escena, grupo] of porEscena) {
      const linea = gsap.timeline({
        scrollTrigger: {
          trigger: escena,
          start: revelar.inicio,
          end: revelar.fin,
          scrub: revelar.scrub,
        },
      });
      // Solo opacidad (no visibility): el enlace de S03 sigue alcanzable con el teclado.
      grupo.forEach((elemento, orden) => {
        linea.fromTo(
          elemento,
          { opacity: 0, y: revelar.y },
          { opacity: 1, y: 0, ease: revelar.ease, duration: PASO },
          orden * PASO * (1 - revelar.solapamiento),
        );
      });
      lineas.push(linea);
    }
  };

  /** Suelta las animaciones y deja el texto visible, sin estilos en línea. */
  const desarmar = (): void => {
    for (const linea of lineas) {
      linea.scrollTrigger?.kill();
      linea.kill();
    }
    lineas = [];
    gsap.set(elementos, { clearProps: 'opacity,transform' });
  };

  // Quieto: el texto queda entero y el scroll no lo mueve. Al reanudar, vuelve a seguirlo.
  const aplicarMovimiento = (quieto: boolean): void => {
    desarmar();
    if (!quieto) {
      armar();
      ScrollTrigger.refresh();
    }
  };
  aplicarMovimiento(estaQuieto());
  const dejarDeEscuchar = alCambiarMovimiento(aplicarMovimiento);

  return () => {
    dejarDeEscuchar();
    desarmar();
  };
}
