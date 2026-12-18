/**
 * Conecta el scroll del inicio con el cubo, con GSAP ScrollTrigger.
 * Un solo valor de scroll, suavizado, del que salen los tramos:
 *   S01 → S02: el cubo se abre y va al centro, rodeando el texto.
 *   S02 → S03: viaja hasta el lugar de la miniatura, que aparece en el medio.
 *   Fin de S03: se vuelve a armar (cuando exista S04).
 * Cada tramo usa la curva de controles (ease-in-out). No toca el scroll: la página baja normal
 * y el cubo la alcanza de a poco, arrancando y frenando sin tirones (un resorte sin rebote).
 * El clic en el cubo armado baja hasta S02 con ScrollToPlugin; tocar la rueda o el dedo lo corta.
 * Con movimiento reducido no hay viaje: el CSS funde el cubo y A01 (--fundido-cubo y --fundido).
 */
import { gsap } from 'gsap';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cubo } from '../config/controles';
import { alCambiarMovimiento, esFundido, estaQuieto } from '../lib/movimiento';
import type { CuboInicio, Recorrido } from './inicio';

const { recorrido: tramos, respiracion, clic } = cubo;
/** Un resorte crítico queda a menos del 2 % del destino a las 6 / omega: así tarda `suavizado`. */
const OMEGA = 6 / tramos.suavizado;
/** Píxeles y píxeles por segundo debajo de los cuales el resorte se da por quieto. */
const QUIETO_PX = 0.5;
/** Tope del paso de tiempo: después de un corte largo no salta. */
const DT_MAXIMO = 0.05;
/** V01 empieza a bajar cuando S03 está a una pantalla de distancia. */
const MARGEN_VIDEO = '100% 0px';

function limitar(valor: number): number {
  return Math.min(1, Math.max(0, valor));
}

function arribaEnPagina(elemento: HTMLElement): number {
  return elemento.getBoundingClientRect().top + window.scrollY;
}

/**
 * @param cuboInicio null si no hay WebGL: igual se conecta el fundido, que no lo necesita.
 * Devuelve la función que suelta los triggers y las escuchas.
 */
export function conectarRecorrido(cuboInicio: CuboInicio | null): () => void {
  const enfoque = document.querySelector<HTMLElement>('[data-escena="enfoque"]');
  const proyectos = document.querySelector<HTMLElement>('[data-escena="proyectos"]');
  if (!enfoque || !proyectos) {
    console.error('Falta S02 o S03 en la página: el cubo no se conecta al scroll');
    return () => {};
  }

  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
  const raiz = document.documentElement;
  const curva = gsap.parseEase(tramos.ease);

  // Marcas en píxeles de scroll. Se miden de nuevo en cada refresh de ScrollTrigger.
  let alto = window.innerHeight;
  let fijaEnfoque = 0;
  let finEnfoque = 0;
  let fijaProyectos = 0;
  let finProyectos = 0;
  const medir = (): void => {
    alto = window.innerHeight;
    fijaEnfoque = arribaEnPagina(enfoque);
    finEnfoque = fijaEnfoque + enfoque.offsetHeight - alto;
    fijaProyectos = arribaEnPagina(proyectos);
    finProyectos = fijaProyectos + proyectos.offsetHeight - alto;
  };

  /** Progreso de un tramo entre dos posiciones de scroll, con la curva. */
  const tramo = (scroll: number, desde: number, hasta: number): number =>
    curva(limitar((scroll - desde) / Math.max(1, hasta - desde)));

  // El scroll suavizado: un resorte sin rebote lo lleva a la posición real.
  // A diferencia de scrub (que sale de golpe y frena), arranca y frena de a poco.
  let suavizado = window.scrollY;
  let velocidad = 0;
  let enMarcha = false;
  const estado: Recorrido = { apertura: 0, centrado: 0, pasaje: 0, desplazamiento: 0 };

  const aplicar = (): void => {
    const scroll = suavizado;
    const abre = tramo(scroll, fijaEnfoque - tramos.abre[0] * alto, fijaEnfoque - tramos.abre[1] * alto);
    const pasaje = tramo(
      scroll,
      fijaProyectos - tramos.pasaje[0] * alto,
      fijaProyectos - tramos.pasaje[1] * alto,
    );
    const cierra = tramo(
      scroll,
      finProyectos + tramos.cierra[0] * alto,
      finProyectos + tramos.cierra[1] * alto,
    );
    estado.apertura = abre * (1 - cierra);
    estado.centrado = abre * (1 - pasaje);
    estado.pasaje = pasaje;
    // El texto de S02 queda fijo entre fijaEnfoque y finEnfoque; antes viene de abajo y después se va.
    estado.desplazamiento =
      scroll < fijaEnfoque ? fijaEnfoque - scroll : scroll > finEnfoque ? finEnfoque - scroll : 0;
    cuboInicio?.fijarRecorrido(estado);

    const fundido = esFundido();
    raiz.style.setProperty('--fundido-cubo', fundido ? String(estado.apertura) : '0');
    raiz.style.setProperty('--fundido', fundido ? String(pasaje) : '0');
  };
  // Al pausar o reanudar, el fundido aparece o se va aunque no haya scroll.
  const dejarDeEscuchar = alCambiarMovimiento(aplicar);

  const ritmo = ScrollTrigger.create({
    trigger: enfoque,
    start: 'top 65%',
    end: 'bottom 35%',
    onToggle: (trigger) => cuboInicio?.fijarRitmo(trigger.isActive ? respiracion.ritmoEnfoque : 1),
  });

  const alCuadro = (_tiempo: number, deltaMs: number): void => {
    const objetivo = window.scrollY;
    const dt = Math.min(DT_MAXIMO, deltaMs / 1000);
    velocidad += (OMEGA * OMEGA * (objetivo - suavizado) - 2 * OMEGA * velocidad) * dt;
    suavizado += velocidad * dt;
    if (Math.abs(objetivo - suavizado) < QUIETO_PX && Math.abs(velocidad) < QUIETO_PX) {
      suavizado = objetivo;
      velocidad = 0;
      gsap.ticker.remove(alCuadro);
      enMarcha = false;
    }
    aplicar();
  };
  // El resorte corre solo mientras el scroll cambia: quieto no gasta cuadros.
  const alScrollear = (): void => {
    if (enMarcha) return;
    enMarcha = true;
    gsap.ticker.add(alCuadro);
  };
  window.addEventListener('scroll', alScrollear, { passive: true });

  // Clic en el cubo armado: baja hasta que S02 queda fija, con el cubo ya abierto alrededor del texto.
  let viaje: gsap.core.Tween | null = null;
  const irAEnfoque = (): void => {
    viaje?.kill();
    if (estaQuieto()) {
      window.scrollTo({ top: fijaEnfoque, behavior: 'instant' });
      return;
    }
    viaje = gsap.to(window, {
      duration: clic.duration,
      ease: clic.ease,
      scrollTo: { y: fijaEnfoque, autoKill: true },
    });
  };
  cuboInicio?.alTocarCubo(irAEnfoque);

  const alRefrescar = (): void => {
    medir();
    aplicar();
  };
  ScrollTrigger.addEventListener('refresh', alRefrescar);
  medir();
  aplicar();

  let observadorVideo: IntersectionObserver | null = null;
  if (cuboInicio) {
    observadorVideo = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((entrada) => entrada.isIntersecting)) {
          cuboInicio.cargarVideo();
          observadorVideo?.disconnect();
        }
      },
      { rootMargin: MARGEN_VIDEO },
    );
    observadorVideo.observe(proyectos);
  }

  // Los tamaños cambian cuando cargan las fuentes.
  document.fonts.ready.then(
    () => ScrollTrigger.refresh(),
    (error: unknown) => console.warn('No se pudo esperar la carga de las fuentes', error),
  );

  return () => {
    ritmo.kill();
    gsap.ticker.remove(alCuadro);
    window.removeEventListener('scroll', alScrollear);
    viaje?.kill();
    cuboInicio?.alTocarCubo(null);
    ScrollTrigger.removeEventListener('refresh', alRefrescar);
    observadorVideo?.disconnect();
    dejarDeEscuchar();
    raiz.style.removeProperty('--fundido-cubo');
    raiz.style.removeProperty('--fundido');
  };
}
