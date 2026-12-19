/**
 * Conecta el scroll del inicio con el cubo, con GSAP ScrollTrigger.
 * Un solo valor de scroll, suavizado, del que salen los tramos:
 *   S01 → S02: el cubo se abre y va al centro, rodeando el texto.
 *   S02 → S03: viaja hasta el lugar de la miniatura, que aparece en el medio.
 *   Fin de S03: la miniatura se va.
 *   S04: se arma de abajo hacia arriba, una capa por paso (misma cuenta que el texto, lib/pasos.ts).
 *   S05: armado entero, con el núcleo más encendido. Con el cursor sobre el botón respira más rápido.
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
  // S04 y S05 son opcionales: sin ellas el cubo queda abierto al final de S03.
  const proceso = document.querySelector<HTMLElement>('[data-escena="proceso"]');
  const contacto = document.querySelector<HTMLElement>('[data-escena="contacto"]');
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
  let fijaProceso = Number.POSITIVE_INFINITY;
  let finProceso = Number.POSITIVE_INFINITY;
  let fijaContacto = Number.POSITIVE_INFINITY;
  const medir = (): void => {
    alto = window.innerHeight;
    fijaEnfoque = arribaEnPagina(enfoque);
    finEnfoque = fijaEnfoque + enfoque.offsetHeight - alto;
    fijaProyectos = arribaEnPagina(proyectos);
    finProyectos = fijaProyectos + proyectos.offsetHeight - alto;
    if (proceso) {
      fijaProceso = arribaEnPagina(proceso);
      finProceso = fijaProceso + proceso.offsetHeight - alto;
    }
    // S05 es la última: puede no llegar arriba de todo. Se toma lo que alcance el scroll.
    if (contacto) fijaContacto = Math.min(arribaEnPagina(contacto), ScrollTrigger.maxScroll(window));
  };

  /** Progreso de un tramo entre dos posiciones de scroll, con la curva. */
  const tramo = (scroll: number, desde: number, hasta: number): number =>
    curva(limitar((scroll - desde) / Math.max(1, hasta - desde)));

  // El scroll suavizado: un resorte sin rebote lo lleva a la posición real.
  // A diferencia de scrub (que sale de golpe y frena), arranca y frena de a poco.
  let suavizado = window.scrollY;
  let velocidad = 0;
  let enMarcha = false;
  const estado: Recorrido = {
    apertura: 0,
    aperturaPiezas: 0,
    armado: 0,
    centrado: 0,
    pasaje: 0,
    deja: 0,
    contacto: 0,
    desplazamiento: 0,
    velocidad: 0,
  };

  const aplicar = (): void => {
    const scroll = suavizado;
    const abre = tramo(scroll, fijaEnfoque - tramos.abre[0] * alto, fijaEnfoque - tramos.abre[1] * alto);
    const pasaje = tramo(
      scroll,
      fijaProyectos - tramos.pasaje[0] * alto,
      fijaProyectos - tramos.pasaje[1] * alto,
    );
    const deja = tramo(scroll, finProyectos + tramos.deja[0] * alto, finProyectos + tramos.deja[1] * alto);
    // Lineal, como la línea de tiempo de los pasos: cada capa ya lleva su curva.
    const armado = limitar((scroll - fijaProceso) / Math.max(1, finProceso - fijaProceso));
    estado.apertura = abre * (1 - armado);
    estado.aperturaPiezas = abre;
    estado.armado = armado;
    estado.centrado = abre * (1 - pasaje);
    estado.pasaje = pasaje;
    estado.deja = deja;
    estado.contacto = tramo(
      scroll,
      fijaContacto - tramos.contacto[0] * alto,
      fijaContacto - tramos.contacto[1] * alto,
    );
    // El texto de S02 queda fijo entre fijaEnfoque y finEnfoque; antes viene de abajo y después se va.
    estado.desplazamiento =
      scroll < fijaEnfoque ? fijaEnfoque - scroll : scroll > finEnfoque ? finEnfoque - scroll : 0;
    // En pantallas por segundo: lo usa la estela de las piezas.
    estado.velocidad = velocidad / alto;
    cuboInicio?.fijarRecorrido(estado);

    const fundido = esFundido();
    raiz.style.setProperty('--fundido-cubo', fundido ? String(estado.apertura) : '0');
    raiz.style.setProperty('--fundido', fundido ? String(pasaje * (1 - deja)) : '0');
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
    boton?.removeEventListener('pointerenter', alEntrarBoton);
    boton?.removeEventListener('pointerleave', alSalirBoton);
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
