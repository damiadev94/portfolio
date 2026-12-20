/**
 * Conecta el scroll del inicio con el cubo, con GSAP ScrollTrigger.
 * Un solo valor de scroll, suavizado, del que salen los tramos:
 *   S01 → S02: el cubo se achica y se calma, a la derecha.
 *   S03 fija: avance lineal de 0 a 1 (ScrollTrigger mide dónde empieza y termina). Las fases de la
 *     pared (aplanar, girar, cerrar) salen de ese avance en pared.ts.
 *   Fin de S03: la pared viaja al lugar del cubo de S04.
 *   S04 fija: la pared vuelve a ser cubo, una capa por paso (misma cuenta que el texto, lib/pasos.ts).
 *   S05: armado entero, con el núcleo más encendido. Con el cursor sobre el botón respira más rápido.
 * No toca el scroll: la página baja normal y el cubo la alcanza de a poco, arrancando y frenando
 * sin tirones (un resorte sin rebote, en lugar de scrub). Va y vuelve igual.
 * El clic en el cubo armado baja hasta S02 con ScrollToPlugin; tocar la rueda o el dedo lo corta.
 * Con movimiento reducido el recorrido es el mismo: cubo.ts funde las piezas en lugar de moverlas.
 */
import { gsap } from 'gsap';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cubo } from '../config/controles';
import { alCambiarMovimiento, estaQuieto } from '../lib/movimiento';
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
 * @param cuboInicio null si no hay WebGL: no hay nada que mover, solo el ritmo y el video.
 * Devuelve la función que suelta los triggers y las escuchas.
 */
export function conectarRecorrido(cuboInicio: CuboInicio | null): () => void {
  const enfoque = document.querySelector<HTMLElement>('[data-escena="enfoque"]');
  const proyectos = document.querySelector<HTMLElement>('[data-escena="proyectos"]');
  // S04 y S05 son opcionales: sin ellas el cubo queda abierto al final de S03.
  const proceso = document.querySelector<HTMLElement>('[data-escena="proceso"]');
  const contacto = document.querySelector<HTMLElement>('[data-escena="contacto"]');
  if (!enfoque || !proyectos) {
    console.error('Falta S02 o S03 en la página: el cubo no se conecta al scroll');
    return () => {};
  }

  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
  const curva = gsap.parseEase(tramos.ease);

  // S03 y S04 quedan fijas mientras su contenedor pasa: ScrollTrigger mide dónde empieza y termina.
  const fijaS03 = ScrollTrigger.create({ trigger: proyectos, start: 'top top', end: 'bottom bottom' });
  const fijaS04 = proceso
    ? ScrollTrigger.create({ trigger: proceso, start: 'top top', end: 'bottom bottom' })
    : null;

  // Marcas en píxeles de scroll. Se miden de nuevo en cada refresh de ScrollTrigger.
  let alto = window.innerHeight;
  let fijaEnfoque = 0;
  let fijaContacto = Number.POSITIVE_INFINITY;
  const medir = (): void => {
    alto = window.innerHeight;
    fijaEnfoque = arribaEnPagina(enfoque);
    // S05 es la última: puede no llegar arriba de todo. Se toma lo que alcance el scroll.
    if (contacto) fijaContacto = Math.min(arribaEnPagina(contacto), ScrollTrigger.maxScroll(window));
  };

  /** Progreso de un tramo entre dos posiciones de scroll, con la curva. */
  const tramo = (scroll: number, desde: number, hasta: number): number =>
    curva(limitar((scroll - desde) / Math.max(1, hasta - desde)));

  /** Avance lineal mientras la escena está fija: las fases y las capas ya llevan su curva. */
  const avanceFija = (scroll: number, trigger: ScrollTrigger | null): number =>
    trigger ? limitar((scroll - trigger.start) / Math.max(1, trigger.end - trigger.start)) : 0;

  // El scroll suavizado: un resorte sin rebote lo lleva a la posición real.
  // A diferencia de scrub (que sale de golpe y frena), arranca y frena de a poco.
  let suavizado = window.scrollY;
  let velocidad = 0;
  let enMarcha = false;
  const estado: Recorrido = {
    enfoque: 0,
    pared: 0,
    armado: 0,
    deja: 0,
    contacto: 0,
    velocidad: 0,
  };

  const aplicar = (): void => {
    const scroll = suavizado;
    estado.enfoque = tramo(scroll, fijaEnfoque - tramos.enfoque[0] * alto, fijaEnfoque - tramos.enfoque[1] * alto);
    estado.pared = avanceFija(scroll, fijaS03);
    estado.deja = tramo(scroll, fijaS03.end + tramos.deja[0] * alto, fijaS03.end + tramos.deja[1] * alto);
    estado.armado = avanceFija(scroll, fijaS04);
    estado.contacto = tramo(
      scroll,
      fijaContacto - tramos.contacto[0] * alto,
      fijaContacto - tramos.contacto[1] * alto,
    );
    // En pantallas por segundo: lo usa la estela de las piezas.
    estado.velocidad = velocidad / alto;
    cuboInicio?.fijarRecorrido(estado);
  };
  // Al pausar o reanudar, el fundido aparece o se va aunque no haya scroll.
  const dejarDeEscuchar = alCambiarMovimiento(aplicar);

  const ritmo = ScrollTrigger.create({
    trigger: enfoque,
    start: 'top 65%',
    end: 'bottom 35%',
    onToggle: (trigger) => cuboInicio?.fijarRitmo(trigger.isActive ? respiracion.ritmoEnfoque : 1),
  });

  // S05: con el cursor sobre el botón, el cubo respira más rápido.
  const boton = contacto?.querySelector<HTMLElement>('[data-boton-contacto]') ?? null;
  const alEntrarBoton = (): void => cuboInicio?.fijarRitmo(respiracion.ritmoContacto);
  const alSalirBoton = (): void => cuboInicio?.fijarRitmo(1);
  boton?.addEventListener('pointerenter', alEntrarBoton);
  boton?.addEventListener('pointerleave', alSalirBoton);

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
    fijaS03.kill();
    fijaS04?.kill();
    boton?.removeEventListener('pointerenter', alEntrarBoton);
    boton?.removeEventListener('pointerleave', alSalirBoton);
    gsap.ticker.remove(alCuadro);
    window.removeEventListener('scroll', alScrollear);
    viaje?.kill();
    cuboInicio?.alTocarCubo(null);
    ScrollTrigger.removeEventListener('refresh', alRefrescar);
    observadorVideo?.disconnect();
    dejarDeEscuchar();
  };
}
