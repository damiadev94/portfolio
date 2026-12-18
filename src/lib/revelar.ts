/**
 * Texto de S02 a S05: aparece de a una línea, atado al scroll.
 * Cada escena tiene una línea de tiempo con sus [data-revela] en orden, y el scroll la recorre
 * (scrub): bajando aparecen, subiendo se van. Fundido y un poco de subida, con curva ease-in-out.
 * Los que están dentro de [data-revela-pasos] (S04) van aparte: entran de a uno mientras la escena
 * está fija, al mismo ritmo con que el cubo arma sus capas (misma cuenta que lib/pasos.ts).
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

interface Grupo {
  trigger: HTMLElement;
  inicio: string;
  fin: string;
  elementos: HTMLElement[];
}

/** Devuelve la función que suelta los triggers y deja el texto visible. */
export function revelarConScroll(): () => void {
  gsap.registerPlugin(ScrollTrigger);
  const elementos = [...document.querySelectorAll<HTMLElement>('[data-revela]')];
  if (elementos.length === 0) return () => {};

  // Agrupa por escena (o por sus pasos), en el orden del documento.
  const grupos = new Map<HTMLElement, Grupo>();
  for (const elemento of elementos) {
    const escena = elemento.closest<HTMLElement>('[data-escena]') ?? elemento;
    const pasos = elemento.closest<HTMLElement>('[data-revela-pasos]');
    const clave = pasos ?? escena;
    const grupo = grupos.get(clave) ?? {
      trigger: escena,
      inicio: pasos ? revelar.pasos.inicio : revelar.inicio,
      fin: pasos ? revelar.pasos.fin : revelar.fin,
      elementos: [],
    };
    grupo.elementos.push(elemento);
    grupos.set(clave, grupo);
  }

  let lineas: gsap.core.Timeline[] = [];

  const armar = (): void => {
    for (const { trigger, inicio, fin, elementos: grupo } of grupos.values()) {
      const linea = gsap.timeline({
        scrollTrigger: { trigger, start: inicio, end: fin, scrub: revelar.scrub },
      });
      // Solo opacidad (no visibility): los enlaces siguen alcanzables con el teclado.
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
