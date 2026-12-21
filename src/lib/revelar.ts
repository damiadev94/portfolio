/**
 * Texto de S02 a S05, atado al scroll línea por línea.
 * Los títulos y párrafos con [data-revela] se parten en las líneas que se ven (SplitText, que viene
 * con GSAP). Cada escena tiene una línea de tiempo con scrub: bajando, las líneas aparecen en orden
 * (la 1, después la 2…); al dejar la escena, se van en el mismo orden. Subiendo, todo vuelve atrás.
 * Las etiquetas, enlaces y botones cuentan como una línea.
 * Los que están dentro de [data-revela-pasos] (S04) entran de a uno mientras la escena está fija.
 * Los que tienen [data-enciende="n"] (las ideas de S02) encienden con su línea la franja n del cubo.
 * Los que tienen [data-capa="n"] (los pasos de S04) abren con su línea la capa n; al irse, queda abierta.
 * Con ventana de lectura [data-lectura] (S02), el texto no entra por líneas: sube con el scroll y la
 * línea que se lee pasa por el centro; el fundido de arriba y abajo lo pone el CSS de la ventana.
 * Quieto (pausa o movimiento reducido), todo queda visible y sin moverse, salvo la subida de la
 * ventana de lectura, que es scroll.
 * Se carga con GSAP, después del primer cuadro. Sin JS, el texto se ve desde el principio.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ui } from '../config/controles';
import { alCambiarMovimiento, estaQuieto } from './movimiento';
import { capas, fijarLuces, luces } from './luces';

const { revelar, lectura } = ui;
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
  /** Ventana de lectura [data-lectura] y su carril [data-carril] (S02): el texto sube con el scroll. */
  ventana: HTMLElement | null;
  carril: HTMLElement | null;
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

/**
 * Posición en la página del borde de arriba de `elemento` cuando su escena todavía no quedó fija:
 * dentro de una escena fija (CSS sticky) se mide contra su contenedor [data-fijo], que en reposo
 * está arriba de la escena. Vale con cualquier scroll.
 */
function arribaEnReposo(elemento: HTMLElement): number {
  const escena = elemento.closest<HTMLElement>('[data-escena]');
  const fijo = elemento.closest<HTMLElement>('[data-fijo]');
  const arriba = elemento.getBoundingClientRect().top;
  if (!escena || !fijo) return arriba + window.scrollY;
  return escena.getBoundingClientRect().top + window.scrollY + (arriba - fijo.getBoundingClientRect().top);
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
      const ventana = trigger.querySelector<HTMLElement>('[data-lectura]');
      const carril = ventana?.querySelector<HTMLElement>('[data-carril]') ?? null;
      escena = { trigger, elementos: [], pasos: [], sale: true, ventana, carril };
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
    elementos.forEach((elemento, orden) => sumarLinea(linea, elemento, desde + orden * duracion * avance, duracion, entra));
  };

  /** Suma a `linea` el fundido de una línea (y la luz o la capa que enciende), desde `momento` y durante `duracion`. */
  const sumarLinea = (
    linea: gsap.core.Timeline,
    elemento: HTMLElement,
    momento: number,
    duracion: number,
    entra: boolean,
  ): void => {
    const desdeValor = entra ? { opacity: 0, y: revelar.y } : { opacity: 1, y: 0 };
    const hastaValor = entra ? { opacity: 1, y: 0 } : { opacity: 0, y: -revelar.y };
    linea.fromTo(
      elemento,
      desdeValor,
      // La salida no se dibuja hasta que llega su momento: si no, taparía la entrada.
      { ...hastaValor, ease: revelar.ease, duration: duracion, immediateRender: entra },
      momento,
    );
    const luz = luces[Number(elemento.closest<HTMLElement>('[data-enciende]')?.dataset.enciende)];
    const capa = entra ? capas[Number(elemento.closest<HTMLElement>('[data-capa]')?.dataset.capa)] : undefined;
    if (capa) {
      linea.fromTo(
        capa,
        { valor: 0 },
        { valor: 1, ease: 'none', duration: duracion, immediateRender: true },
        momento,
      );
    }
    if (luz) {
      linea.fromTo(
        luz,
        { valor: entra ? 0 : 1 },
        { valor: entra ? 1 : 0, ease: 'none', duration: duracion, immediateRender: entra },
        momento,
      );
    }
  };

  const armar = (): void => {
    for (const escena of escenas) {
      const { trigger } = escena;
      const texto = escena.elementos.flatMap(lineasDe);
      const pasos = escena.pasos.flatMap(lineasDe);
      animados.push(...texto, ...pasos);

      const alto = window.innerHeight;
      const pasosDesde = posicion(trigger, revelar.pasos.inicio);
      const pasosHasta = posicion(trigger, revelar.pasos.fin);
      const sale = posicion(trigger, revelar.salida.inicio);
      const salio = posicion(trigger, revelar.salida.fin);
      // Entrada: cada línea tiene su tramo, desde que su borde de arriba toca `linea.desde` de la
      // pantalla y durante `linea.recorrido` pantallas. Las de más abajo entran después: van en orden.
      // En las escenas fijas termina antes de la salida.
      // Con ventana de lectura no hay entrada: las líneas aparecen por el fundido de abajo (armarLectura).
      const conLectura = escena.ventana !== null && escena.carril !== null;
      const recorrido = revelar.linea.recorrido * alto;
      const entradas = (conLectura ? [] : texto).map((elemento) => {
        const desde = arribaEnReposo(elemento) - revelar.linea.desde * alto;
        const hasta = escena.sale ? Math.min(desde + recorrido, sale) : desde + recorrido;
        return { elemento, desde, duracion: Math.max(1, hasta - desde) };
      });
      const comienzo = Math.min(
        ...entradas.map(({ desde }) => desde),
        pasos.length > 0 ? pasosDesde : Infinity,
        conLectura ? sale : Infinity,
      );
      const entro = Math.max(...entradas.map(({ desde, duracion }) => desde + duracion), comienzo + 1);
      const final = escena.sale ? salio : Math.max(entro, pasos.length > 0 ? pasosHasta : entro);

      // El tiempo de la línea de tiempo está en píxeles de scroll: cada tanda cae en su lugar.
      const linea = gsap.timeline({
        scrollTrigger: { trigger, start: comienzo, end: final, scrub: revelar.scrub },
      });
      for (const { elemento, desde, duracion } of entradas) sumarLinea(linea, elemento, desde - comienzo, duracion, true);
      sumarTanda(linea, pasos, pasosDesde - comienzo, pasosHasta - comienzo, true);
      if (escena.sale) sumarTanda(linea, [...texto, ...pasos], sale - comienzo, salio - comienzo, false);
      // Que la línea de tiempo dure exactamente lo que el tramo de scroll.
      linea.set({}, {}, final - comienzo);
      lineas.push(linea);
    }
  };

  /**
   * Ventana de lectura: desde que la escena queda fija hasta que empieza a vaciarse, el carril sube
   * con el scroll y cada elemento pasa por el centro de la ventana (del primero al último).
   * Arma también con movimiento quieto: es scroll, no movimiento propio. `conLuces`: cada idea
   * enciende su franja al llegar al centro (quieto quedan encendidas).
   */
  const armarLectura = (conLuces: boolean): void => {
    for (const { trigger, ventana, carril, elementos } of escenas) {
      const primero = elementos[0];
      const ultimo = elementos[elementos.length - 1];
      if (!ventana || !carril || !primero || !ultimo) continue;
      ventana.setAttribute('data-lectura-activa', '');
      animados.push(carril);

      // Medidas con el carril en reposo (desarmar le sacó el transform).
      const arribaCarril = carril.getBoundingClientRect().top;
      const centroDe = (elemento: HTMLElement): number => {
        const caja = elemento.getBoundingClientRect();
        return caja.top + caja.height / 2 - arribaCarril;
      };
      const medio = ventana.clientHeight / 2;
      const centroPrimero = centroDe(primero);
      const tramo = Math.max(1, centroDe(ultimo) - centroPrimero);

      const linea = gsap.timeline({
        scrollTrigger: {
          trigger,
          start: posicion(trigger, 'top top'),
          end: posicion(trigger, revelar.salida.inicio),
          scrub: revelar.scrub,
        },
      });
      // Tiempo de 0 a 1: la fracción de la subida.
      linea.fromTo(
        carril,
        { y: medio - centroPrimero },
        { y: medio - centroPrimero - tramo, ease: 'none', duration: 1, immediateRender: true },
        0,
      );
      if (conLuces) {
        for (const elemento of elementos) {
          const luz = luces[Number(elemento.closest<HTMLElement>('[data-enciende]')?.dataset.enciende)];
          if (!luz) continue;
          const llega = (centroDe(elemento) - centroPrimero) / tramo;
          const momento = Math.min(Math.max(0, llega - lectura.luz / 2), 1 - lectura.luz);
          linea.fromTo(luz, { valor: 0 }, { valor: 1, ease: 'none', duration: lectura.luz, immediateRender: true }, momento);
        }
      }
      lineas.push(linea);
    }
  };

  /** Suelta las animaciones, junta las líneas partidas y deja el texto visible. */
  const desarmar = (): void => {
    for (const { ventana } of escenas) ventana?.removeAttribute('data-lectura-activa');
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
    if (!quieto) armar();
    armarLectura(!quieto);
    ScrollTrigger.refresh();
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
