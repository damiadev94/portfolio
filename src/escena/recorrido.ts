/**
 * Conecta el scroll del inicio con el cubo, con GSAP ScrollTrigger.
 * Prueba "Entrar al cubo": un solo ScrollTrigger sobre toda la página, con scrub, lleva un valor
 * de scroll suavizado. De ahí escena/viaje.ts saca la posición de la cámara en su curva y las fases
 * (pasillo, luz de adentro, salida).
 * No toca el scroll: la página baja normal (S02, S03 y S04 quedan fijas con CSS sticky) y la cámara
 * la alcanza con el scrub. Va y vuelve igual.
 * El clic en el cubo del hero baja hasta S02 con ScrollToPlugin; tocar la rueda o el dedo lo corta.
 */
import { gsap } from 'gsap';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { cubo } from '../config/controles';
import { estaQuieto } from '../lib/movimiento';
import type { CuboInicio, Recorrido } from './inicio';

const { respiracion, clic, viaje } = cubo;
/** V01 empieza a bajar cuando S03 está a una pantalla de distancia. */
const MARGEN_VIDEO = '100% 0px';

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
  const contacto = document.querySelector<HTMLElement>('[data-escena="contacto"]');
  if (!enfoque || !proyectos) {
    console.error('Falta S02 o S03 en la página: el cubo no se conecta al scroll');
    return () => {};
  }

  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

  // Un valor que sigue al scroll con scrub: el ScrollTrigger maestro, sobre toda la página.
  const estado: Recorrido = { scroll: window.scrollY, velocidad: 0 };
  const seguidor = { scroll: 0 };
  let disparador: ScrollTrigger | undefined;
  const maestro = gsap.to(seguidor, {
    scroll: () => ScrollTrigger.maxScroll(window),
    ease: 'none',
    scrollTrigger: {
      start: 0,
      end: 'max',
      scrub: viaje.scrub,
      invalidateOnRefresh: true,
    },
    onUpdate: () => {
      estado.scroll = seguidor.scroll;
      // En pantallas por segundo: lo usa la estela de las piezas en el hero.
      estado.velocidad = (disparador?.getVelocity() ?? 0) / window.innerHeight;
      cuboInicio?.fijarRecorrido(estado);
    },
  });

  disparador = maestro.scrollTrigger;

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

  // Clic en el cubo del hero: baja hasta que S02 queda fija, con la cámara ya adentro.
  let bajada: gsap.core.Tween | null = null;
  const irAEnfoque = (): void => {
    bajada?.kill();
    const destino = arribaEnPagina(enfoque);
    if (estaQuieto()) {
      window.scrollTo({ top: destino, behavior: 'instant' });
      return;
    }
    bajada = gsap.to(window, {
      duration: clic.duration,
      ease: clic.ease,
      scrollTo: { y: destino, autoKill: true },
    });
  };
  cuboInicio?.alTocarCubo(irAEnfoque);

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
    maestro.scrollTrigger?.kill();
    maestro.kill();
    ritmo.kill();
    boton?.removeEventListener('pointerenter', alEntrarBoton);
    boton?.removeEventListener('pointerleave', alSalirBoton);
    bajada?.kill();
    cuboInicio?.alTocarCubo(null);
    observadorVideo?.disconnect();
  };
}
