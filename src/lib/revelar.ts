/**
 * Texto de S02 a S05, atado al scroll línea por línea.
 * Los títulos y párrafos con [data-revela] se parten en las líneas que se ven (SplitText, que viene
 * con GSAP). Cada escena tiene una línea de tiempo con scrub: bajando, las líneas aparecen en orden
 * (la 1, después la 2…); al dejar la escena, se van en el mismo orden. Subiendo, todo vuelve atrás.
 * Las etiquetas, enlaces y botones cuentan como una línea.
 * Los que están dentro de [data-revela-pasos] (S04) entran de a uno mientras la escena está fija.
 * Los que tienen [data-enciende="n"] (las ideas de S02) encienden con su línea la franja n del cubo.
 * Los que tienen [data-capa="n"] (los pasos de S04) abren con su línea la capa n; al irse, queda abierta.
 * Quieto (pausa o movimiento reducido), todo queda visible y sin moverse.
 * Se carga con GSAP, después del primer cuadro. Sin JS, el texto se ve desde el principio.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ui } from '../config/controles';
import { alCambiarMovimiento, estaQuieto } from './movimiento';
import { capas, fijarLuces, luces } from './luces';

const { revelar } = ui;
/** Se parten en líneas: lo demás (etiquetas, enlaces, botones) es una sola línea. */
const SE_PARTEN = new Set(['H1', 'H2', 'H3', 'P']);
/** Espera después del último cambio de tamaño antes de volver a partir las líneas. */
const ESPERA_TAMANO_MS = 200;

interface Escena {
  trigger: HTMLElement;
  /** Elementos con [data-revela], en el orden del documento. */
  elementos: HTMLElement[];
  pasos: HTMLElement[];
  /** La última escena no se vacía al final. */
  sale: boolean;
}

/**
 * Posición de scroll de una regla de ScrollTrigger como 'top 80%' o 'bottom bottom', sobre `elemento`.
 * Las escenas fijas usan CSS sticky: su caja no se mueve y la medida vale siempre.
 */
function posicion(elemento: HTMLElement, regla: string): number {
  const [borde = 'top', pantalla = 'top'] = regla.split(' ');
  const rect = elemento.getBoundingClientRect();
  const enPagina =
    window.scrollY + (borde === 'bottom' ? rect.bottom : borde === 'center' ? rect.top + rect.height / 2 : rect.top);
  const altura =
    pantalla === 'bottom' ? 1 : pantalla === 'center' ? 0.5 : pantalla === 'top' ? 0 : Number.parseFloat(pantalla) / 100;
  return enPagina - altura * window.innerHeight;
}

/** Devuelve la función que suelta los triggers y deja el texto visible. */
export function revelarConScroll(): () => void {
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const todos = [...document.querySelectorAll<HTMLElement>('[data-revela]')];
  if (todos.length === 0) return () => {};

  // Agrupa por escena, en el orden del documento.
  const escenas: Escena[] = [];
  for (const elemento of todos) {
    const trigger = elemento.closest<HTMLElement>('[data-escena]') ?? elemento;
    let escena = escenas.find((candidata) => candidata.trigger === trigger);
    if (!escena) {
      escena = { trigger, elementos: [], pasos: [], sale: true };
      escenas.push(escena);
    }
    if (elemento.closest('[data-revela-pasos]')) escena.pasos.push(elemento);
    else escena.elementos.push(elemento);
  }
  const ultima = escenas[escenas.length - 1];
  if (ultima) ultima.sale = false;

  let partidos: SplitText[] = [];
  let lineas: gsap.core.Timeline[] = [];
  let animados: HTMLElement[] = [];

  /** Las líneas que se ven de un elemento: partido si es texto corrido, entero si no. */
  const lineasDe = (elemento: HTMLElement): HTMLElement[] => {
    if (!SE_PARTEN.has(elemento.tagName)) return [elemento];
    const partido = SplitText.create(elemento, { type: 'lines', linesClass: 'linea-revela' });
    partidos.push(partido);
    return partido.lines.filter((linea): linea is HTMLElement => linea instanceof HTMLElement);
  };

  /**
   * Suma a `linea` una tanda de líneas, una detrás de otra, entre `desde` y `hasta` (en píxeles
   * de scroll, contados desde el comienzo de la línea de tiempo).
   */
  const sumarTanda = (
    linea: gsap.core.Timeline,
    elementos: HTMLElement[],
    desde: number,
    hasta: number,
    entra: boolean,
  ): void => {
    if (elementos.length === 0 || hasta <= desde) return;
    const avance = 1 - revelar.solapamiento;
    const duracion = (hasta - desde) / (1 + (elementos.length - 1) * avance);
    elementos.forEach((elemento, orden) => {
      const desdeValor = entra ? { opacity: 0, y: revelar.y } : { opacity: 1, y: 0 };
      const hastaValor = entra ? { opacity: 1, y: 0 } : { opacity: 0, y: -revelar.y };
      linea.fromTo(
        elemento,
        desdeValor,
        // La salida no se dibuja hasta que llega su momento: si no, taparía la entrada.
        { ...hastaValor, ease: revelar.ease, duration: duracion, immediateRender: entra },
        desde + orden * duracion * avance,
      );
      const luz = luces[Number(elemento.closest<HTMLElement>('[data-enciende]')?.dataset.enciende)];
      const capa = entra ? capas[Number(elemento.closest<HTMLElement>('[data-capa]')?.dataset.capa)] : undefined;
      if (capa) {
        linea.fromTo(
          capa,
          { valor: 0 },
          { valor: 1, ease: 'none', duration: duracion, immediateRender: true },
          desde + orden * duracion * avance,
        );
      }
      if (luz) {
        linea.fromTo(
          luz,
          { valor: entra ? 0 : 1 },
          { valor: entra ? 1 : 0, ease: 'none', duration: duracion, immediateRender: entra },
          desde + orden * duracion * avance,
        );
      }
    });
  };

  const armar = (): void => {
    for (const escena of escenas) {
      const { trigger } = escena;
      const texto = escena.elementos.flatMap(lineasDe);
      const pasos = escena.pasos.flatMap(lineasDe);
      animados.push(...texto, ...pasos);

      const entra = posicion(trigger, revelar.inicio);
      const entro = posicion(trigger, revelar.fin);
      const pasosDesde = posicion(trigger, revelar.pasos.inicio);
      const pasosHasta = posicion(trigger, revelar.pasos.fin);
      const sale = posicion(trigger, revelar.salida.inicio);
      const salio = posicion(trigger, revelar.salida.fin);
      const comienzo = entra;
      const final = escena.sale ? salio : Math.max(entro, pasos.length > 0 ? pasosHasta : entro);

      // El tiempo de la línea de tiempo está en píxeles de scroll: cada tanda cae en su lugar.
      const linea = gsap.timeline({
        scrollTrigger: { trigger, start: comienzo, end: final, scrub: revelar.scrub },
      });
      sumarTanda(linea, texto, 0, entro - comienzo, true);
      sumarTanda(linea, pasos, pasosDesde - comienzo, pasosHasta - comienzo, true);
      if (escena.sale) sumarTanda(linea, [...texto, ...pasos], sale - comienzo, salio - comienzo, false);
      // Que la línea de tiempo dure exactamente lo que el tramo de scroll.
      linea.set({}, {}, final - comienzo);
      lineas.push(linea);
    }
  };

  /** Suelta las animaciones, junta las líneas partidas y deja el texto visible. */
  const desarmar = (): void => {
    for (const linea of lineas) {
      linea.scrollTrigger?.kill();
      linea.kill();
    }
    lineas = [];
    if (animados.length > 0) gsap.set(animados, { clearProps: 'opacity,transform' });
    animados = [];
    for (const partido of partidos) partido.revert();
    partidos = [];
    // Quieto, las ideas están a la vista: sus luces, encendidas.
    fijarLuces(1);
  };

  // Quieto: el texto queda entero y el scroll no lo mueve. Al reanudar, vuelve a seguirlo.
  const aplicarMovimiento = (quieto: boolean): void => {
    desarmar();
    if (!quieto) {
      armar();
      ScrollTrigger.refresh();
    }
  };

  // Con otro ancho las líneas cortan distinto: se parten de nuevo.
  let ancho = window.innerWidth;
  let espera = 0;
  const alCambiarTamano = (): void => {
    if (window.innerWidth === ancho) return;
    ancho = window.innerWidth;
    window.clearTimeout(espera);
    espera = window.setTimeout(() => aplicarMovimiento(estaQuieto()), ESPERA_TAMANO_MS);
  };
  window.addEventListener('resize', alCambiarTamano);

  // Con las fuentes cargadas las líneas cortan donde van a quedar.
  document.fonts.ready.then(
    () => aplicarMovimiento(estaQuieto()),
    (error: unknown) => {
      console.warn('No se pudo esperar la carga de las fuentes', error);
      aplicarMovimiento(estaQuieto());
    },
  );
  const dejarDeEscuchar = alCambiarMovimiento(aplicarMovimiento);

  return () => {
    dejarDeEscuchar();
    window.removeEventListener('resize', alCambiarTamano);
    window.clearTimeout(espera);
    desarmar();
  };
}
