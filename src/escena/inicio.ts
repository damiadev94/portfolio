/**
 * El cubo del inicio: un solo canvas fijo para S01, S02 y S03.
 * S01: armado a la derecha. Respira, gira solo y se arrastra. Con el cursor encima se abre un cráter
 * que deja ver la nebulosa y las chispas de adentro. Un clic lo lleva a S02.
 * Con mouse, una grilla en el fondo aparece alrededor del cursor.
 * S02: se abre, va al centro y rodea el texto. Respira más lento.
 * S03: viaja hasta el lugar de la miniatura y la rodea.
 * S04: la miniatura se va y el cubo se arma de abajo hacia arriba, una capa por paso.
 * S05: armado entero, con el núcleo más encendido.
 * Quieto (pausa o movimiento reducido): armado, sin respirar ni girar solo. El arrastre y el
 * recorrido siguen respondiendo, y solo se dibuja mientras algo cambia.
 */
import { Box3, Vector3 } from 'three';
import { Cubo, type Hueco, type Recorte } from './cubo';
import { Miniatura } from './miniatura';
import { Nebulosa } from './nebulosa';
import { Grilla } from './grilla';
import { Chispas } from './chispas';
import { cubo } from '../config/controles';
import { Escena, type Zona } from './escena';
import { alCambiarMovimiento, esFundido, estaQuieto } from '../lib/movimiento';

const {
  piezas,
  arrastre,
  entrada,
  respiracion,
  apertura,
  cursor,
  vibracion,
  enfoque,
  nucleo,
  nebulosa: controlesNebulosa,
} = cubo;
/** Mismo corte que la grilla de 12 columnas en tokens.css. */
const CONSULTA_COMPUTADORA = '(min-width: 1024px)';
const CONSULTA_CURSOR = '(hover: hover) and (pointer: fine)';
const MS_POR_CUADRO = 16;
const DT_MAXIMO_MS = 40;
/** Debajo de esta velocidad, en radianes por cuadro, la inercia se da por terminada. */
const VELOCIDAD_MINIMA = 0.00002;
/** Diferencias que ya no se notan: el cambio se da por terminado y el loop puede frenar. */
const DIFERENCIA_MINIMA = 0.001;
/** Píxeles que puede moverse el puntero para que cuente como clic y no como arrastre. */
const TOLERANCIA_CLIC = 6;
/** La caja que detecta el cursor es un poco más grande que el cubo. */
const MARGEN_CAJA_CURSOR = 1.15;
const PROPORCION_MINIATURA = 9 / 16;
/** Hasta esta apertura el cubo cuenta como armado: el clic lleva a S02. */
const ARMADO_HASTA = 0.5;

// controles.ts usa grados y segundos; acá se pasa a radianes por cuadro de 16 ms.
const RADIANES = Math.PI / 180;
const INCLINACION_INICIAL = arrastre.inclinacionInicial * RADIANES;
const ROTACION_INICIAL = arrastre.rotacionInicial * RADIANES;
const INCLINACION_MAXIMA = arrastre.inclinacionMax * RADIANES;
const GIRO_SOLO = ((arrastre.giroSolo * RADIANES) / 1000) * MS_POR_CUADRO;
const SENSIBILIDAD = arrastre.sensibilidad * RADIANES;
const MOUSE_X = arrastre.mouse.x * RADIANES;
const MOUSE_Y = arrastre.mouse.y * RADIANES;
const DURACION_ENTRADA_MS = entrada.duration * 1000;
const CAMBIO_RITMO_MS = respiracion.cambioRitmo * 1000;

export interface OpcionesInicio {
  /** A01 y V01 del proyecto que muestra S03. */
  imagen: string;
  video: string;
  videoCelular: string;
  /** Página del proyecto: la abre el clic en la miniatura. */
  enlace: string;
  /** Texto de S02 que las piezas rodean. Se mide cuando está fijo en pantalla. */
  textoEnfoque: HTMLElement | null;
}

/** Lo que maneja el scroll. Todo de 0 a 1, ya suavizado. */
export interface Recorrido {
  /** 0 armado, 1 abierto. En conjunto: en S04 baja a medida que se arman las capas. */
  apertura: number;
  /** Apertura de cada pieza antes del armado de S04. */
  aperturaPiezas: number;
  /** 0 a 1: S04 arma el cubo de abajo hacia arriba. */
  armado: number;
  /** 0 en su zona, 1 en el centro de la pantalla (S02). */
  centrado: number;
  /** 0 rodea el texto de S02, 1 rodea la miniatura de S03. */
  pasaje: number;
  /** 0 a 1: S03 termina, la miniatura se va y el hueco se cierra. */
  deja: number;
  /** 0 a 1: llegada a S05, el núcleo se enciende más. */
  contacto: number;
  /** Píxeles que el texto de S02 está corrido de su lugar fijo (positivo, más abajo). */
  desplazamiento: number;
}

export interface CuboInicio {
  fijarRecorrido(recorrido: Recorrido): void;
  /** 1 normal, menos de 1 más lento. Lo maneja S02. */
  fijarRitmo(valor: number): void;
  /** Empieza a bajar V01. Se llama al acercarse a S03. */
  cargarVideo(): void;
  /** Qué hacer con un clic en el cubo armado (el recorrido baja hasta S02). null lo quita. */
  alTocarCubo(accion: (() => void) | null): void;
  soltar(): void;
}

function marcarSinWebgl(motivo: unknown): void {
  document.documentElement.dataset.webgl = 'no';
  console.error('El cubo no puede dibujarse: se muestra la imagen A02', motivo);
}

/** Zona del cubo en el canvas fijo, medida con la página arriba de todo. */
function medirZona(lugar: HTMLElement): Zona {
  const rect = lugar.getBoundingClientRect();
  return { x: rect.left, y: rect.top + window.scrollY, ancho: rect.width, alto: rect.height };
}

/**
 * Rectángulo de un elemento con su escena arriba de todo (fija, o llegada al tope),
 * en píxeles de la pantalla. Sirve para el texto de S02 y el lugar del cubo en S04 y S05.
 */
function medirEnEscena(elemento: HTMLElement): Zona {
  const contenedor =
    elemento.closest<HTMLElement>('[data-fijo]') ?? elemento.closest<HTMLElement>('[data-escena]') ?? elemento;
  const rect = elemento.getBoundingClientRect();
  const rectContenedor = contenedor.getBoundingClientRect();
  return { x: rect.left, y: rect.top - rectContenedor.top, ancho: rect.width, alto: rect.height };
}

/** Mezcla dos zonas en `destino`. */
function mezclarZona(desde: Zona, hasta: Zona, t: number, destino: Zona): Zona {
  destino.x = desde.x + (hasta.x - desde.x) * t;
  destino.y = desde.y + (hasta.y - desde.y) * t;
  destino.ancho = desde.ancho + (hasta.ancho - desde.ancho) * t;
  destino.alto = desde.alto + (hasta.alto - desde.alto) * t;
  return destino;
}

/** Contador de cuadros por segundo, solo con ?fps en la dirección. Para medir en equipos reales. */
function crearContador(): ((ahora: number) => void) | null {
  if (!new URLSearchParams(window.location.search).has('fps')) return null;
  const cartel = document.createElement('output');
  cartel.style.cssText =
    'position:fixed;top:0;right:0;z-index:20;padding:4px 8px;background:var(--fondo);color:var(--texto-2);font:12px monospace';
  document.body.append(cartel);
  let cuadros = 0;
  let desde = 0;
  return (ahora) => {
    cuadros++;
    if (desde === 0) desde = ahora;
    if (ahora - desde >= 1000) {
      cartel.textContent = `${cuadros} cuadros/s`;
      cuadros = 0;
      desde = ahora;
    }
  };
}

/** Arranca y llega con velocidad cero. */
const suavizar = (valor: number): number => valor * valor * (3 - 2 * valor);

const interpolar = (desde: number, hasta: number, t: number): number => desde + (hasta - desde) * t;

/** Devuelve null si no hay WebGL: la página queda con A02 y A01 en HTML. */
export function iniciarCubo(opciones: OpcionesInicio): CuboInicio | null {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-cubo]');
  const lugar = document.querySelector<HTMLElement>('[data-lugar-cubo]');
  if (!canvas || !lugar) {
    marcarSinWebgl(new Error('Falta [data-cubo] o [data-lugar-cubo] en la página'));
    return null;
  }
  if (document.documentElement.dataset.webgl === 'no') return null;

  const esComputadora = window.matchMedia(CONSULTA_COMPUTADORA).matches;
  const conCursor = window.matchMedia(CONSULTA_CURSOR).matches;
  let escena: Escena;
  let cuboMalla: Cubo;
  let miniatura: Miniatura;
  let nebulosa: Nebulosa;
  // Grilla y chispas solo con mouse: en el celular no hay cursor que las muestre.
  let grilla: Grilla | null = null;
  let chispas: Chispas | null = null;
  try {
    escena = new Escena(canvas, esComputadora);
    cuboMalla = new Cubo(
      esComputadora ? piezas.cantidad.computadora : piezas.cantidad.celular,
      esComputadora ? piezas.segmentosBisel.computadora : piezas.segmentosBisel.celular,
      esComputadora,
    );
    cuboMalla.usarEntorno(escena.entorno);
    miniatura = new Miniatura(
      opciones.imagen,
      esComputadora ? opciones.video : opciones.videoCelular,
      () => pedirCuadro(),
    );
    nebulosa = new Nebulosa();
    escena.agregar(cuboMalla.grupo);
    escena.agregar(nebulosa.grupo);
    escena.agregarEncima(miniatura.malla);
    if (conCursor) {
      grilla = new Grilla();
      chispas = new Chispas();
      escena.agregar(grilla.malla);
      escena.agregar(chispas.puntos);
    }
  } catch (error) {
    marcarSinWebgl(error);
    return null;
  }
  const escalaMiniatura = esComputadora ? 1 : apertura.miniatura.escalaCelular;
  /** Ancho de la miniatura terminada, en unidades de escena. Sale del lugar del cubo. */
  let anchoMiniatura = 1;
  const mitadCaja = (piezas.lado / 2) * MARGEN_CAJA_CURSOR;
  // El clic usa el cubo; el cráter, una caja más grande: empieza a abrirse antes de llegar.
  const cajaClic = new Box3(
    new Vector3(-mitadCaja, -mitadCaja, -mitadCaja),
    new Vector3(mitadCaja, mitadCaja, mitadCaja),
  );
  const cajaCursor = cajaClic.clone().expandByScalar(cursor.margen);
  const puntoDescartado = new Vector3();
  const contarCuadro = crearContador();

  // La entrada se ve una vez por visita, igual que la del texto.
  const conEntrada = document.documentElement.dataset.entrada !== undefined && !estaQuieto();
  let inicioEntrada = -1;
  let segundos = 0;
  let ritmo = 1;
  let ritmoObjetivo = 1;
  let recorrido: Recorrido = {
    apertura: 0,
    aperturaPiezas: 0,
    armado: 0,
    centrado: 0,
    pasaje: 0,
    deja: 0,
    contacto: 0,
    desplazamiento: 0,
  };
  // Lugar del cubo en cada escena. S04 y S05 marcan el suyo: en el celular el texto es más alto
  // y el cubo tiene que achicarse para no taparlo. En computadora coinciden con el de S01.
  const lugarProceso = document.querySelector<HTMLElement>('[data-lugar-proceso]');
  const lugarContacto = document.querySelector<HTMLElement>('[data-lugar-contacto]');
  let zonaInicio: Zona = medirZona(lugar);
  let zonaProceso: Zona = zonaInicio;
  let zonaContacto: Zona = zonaInicio;
  const zona: Zona = { ...zonaInicio };
  const zonaIntermedia: Zona = { ...zonaInicio };
  let texto: Zona | null = null;
  let inclinacion = INCLINACION_INICIAL;
  let rotacion = ROTACION_INICIAL;
  let velocidadInclinacion = 0;
  let velocidadRotacion = estaQuieto() ? 0 : GIRO_SOLO;
  let mouseX = 0;
  let mouseY = 0;
  let objetivoMouseX = 0;
  let objetivoMouseY = 0;
  let puntero: {
    id: number;
    x: number;
    y: number;
    inicioX: number;
    inicioY: number;
    esTactil: boolean;
  } | null = null;
  let sobreMiniatura = false;
  let accionCubo: (() => void) | null = null;
  // Reacción al cursor: dónde está sobre el cubo y cuánta fuerza tiene.
  const cursorObjetivo = new Vector3();
  const cursorSuave = new Vector3();
  const direccionObjetivo = new Vector3(0, 0, -1);
  const direccionSuave = new Vector3(0, 0, -1);
  let grillaCambiando = false;
  let sobreCubo = false;
  let fuerzaCursor = 0;
  let cercaniaObjetivo = 0;
  let cercania = 0;
  const puntoCercano = new Vector3();
  let pendienteX = 0;
  let pendienteY = 0;
  let cuadro = 0;
  let anterior = 0;

  const estadoCubo = {
    segundos: 0,
    entrada: 1,
    apertura: 0,
    aperturaPiezas: 0,
    armado: 0,
    recorte: null as Recorte | null,
    hueco: null as Hueco | null,
    cursor: cursorSuave,
    direccionCursor: direccionSuave,
    fuerzaCursor: 0,
    cercania: 0,
    puntoCercano,
    profundidad: 1,
  };
  const recorte: Recorte = { eje: esComputadora ? 'x' : 'y', limite: 0, peso: 0 };
  const hueco: Hueco = { x: 0, y: 0, mitadAncho: 1, mitadAlto: 1 };

  /** Lugar del cubo para el recorrido actual: de S01 al de S04 al irse S03, y al de S05 al llegar. */
  const ubicarZona = (): Zona => {
    mezclarZona(zonaInicio, zonaProceso, recorrido.deja, zonaIntermedia);
    return mezclarZona(zonaIntermedia, zonaContacto, recorrido.contacto, zona);
  };

  const encuadrar = (): void => {
    zonaInicio = medirZona(lugar);
    zonaProceso = lugarProceso ? medirEnEscena(lugarProceso) : zonaInicio;
    zonaContacto = lugarContacto ? medirEnEscena(lugarContacto) : zonaProceso;
    texto = opciones.textoEnfoque ? medirEnEscena(opciones.textoEnfoque) : null;
    escena.encuadrar(canvas.clientWidth, canvas.clientHeight, ubicarZona());
    grilla?.encuadrar(canvas.clientHeight, escena.pixeles);
    pedirCuadro();
  };

  /**
   * Hueco y recorte para este cuadro, en unidades de escena desde el centro del cubo.
   * El hueco viaja del texto de S02 a la miniatura de S03; el recorte protege el texto de
   * S01 y S03, que están al costado, y se apaga cuando el cubo está al centro.
   */
  const ubicarEnPantalla = (abierta: number): void => {
    const escala = escena.unidadesPorPixel;
    const centroX = escena.centroCuboX;
    const centroY = escena.centroCuboY;
    const margen = enfoque.margen;

    // Texto de S02: de su lugar fijo, corrido por el scroll mientras entra o sale.
    let textoX = 0;
    let textoY = 0;
    let textoMitadAncho = 0;
    let textoMitadAlto = 0;
    if (texto) {
      textoX = (texto.x + texto.ancho / 2 - centroX) * escala;
      textoY = -(texto.y + texto.alto / 2 + recorrido.desplazamiento - centroY) * escala;
      textoMitadAncho = (texto.ancho / 2 + margen) * escala;
      textoMitadAlto = (texto.alto / 2 + margen) * escala;
    }
    // Miniatura de S03: en el centro del cubo, del ancho del lugar del cubo.
    const { ocupacion } = apertura.miniatura;
    const anchoPixeles = Math.min(zona.ancho * ocupacion, (zona.alto * ocupacion) / PROPORCION_MINIATURA);
    anchoMiniatura = anchoPixeles * escala * escalaMiniatura;
    const miniaturaMitadAncho = anchoMiniatura / 2 + apertura.margenMiniatura;
    const miniaturaMitadAlto = (anchoMiniatura / 2) * PROPORCION_MINIATURA + apertura.margenMiniatura;

    const t = texto ? recorrido.pasaje : 1;
    hueco.x = interpolar(textoX, 0, t);
    hueco.y = interpolar(textoY, 0, t);
    // Al irse la miniatura el hueco se cierra: las piezas sueltas vuelven a ocupar el centro.
    const cierre = 1 - recorrido.deja;
    hueco.mitadAncho = Math.max(DIFERENCIA_MINIMA, interpolar(textoMitadAncho, miniaturaMitadAncho, t) * cierre);
    hueco.mitadAlto = Math.max(DIFERENCIA_MINIMA, interpolar(textoMitadAlto, miniaturaMitadAlto, t) * cierre);
    estadoCubo.hueco = abierta > 0 && recorrido.deja < 1 ? hueco : null;

    // Computadora: el texto está a la izquierda de la zona. Celular: abajo.
    recorte.limite = esComputadora
      ? (zona.x - centroX) * escala + apertura.margenTexto
      : -(zona.y + zona.alto - centroY) * escala + apertura.margenTexto;
    // Se enciende rápido al dejar el centro: protege el texto de S01 y S03 que entra o sale.
    recorte.peso = Math.min(1, (1 - recorrido.centrado) * apertura.recorteRapido);
    estadoCubo.recorte = recorte;
  };

  const avanzar = (dtMs: number, quieto: boolean): void => {
    const pasos = dtMs / MS_POR_CUADRO;
    if (!quieto) {
      // El ritmo cambia de a poco: la respiración se frena sin saltos.
      ritmo += (ritmoObjetivo - ritmo) * (1 - Math.exp(-dtMs / CAMBIO_RITMO_MS));
      segundos += (dtMs / 1000) * ritmo;
    }

    if (puntero) {
      // Gira lo arrastrado y guarda la velocidad para la inercia al soltar.
      const giroX = pendienteX * SENSIBILIDAD;
      const giroY = pendienteY * SENSIBILIDAD;
      rotacion += giroX;
      inclinacion += giroY;
      velocidadRotacion = pasos > 0 ? giroX / pasos : 0;
      velocidadInclinacion = pasos > 0 ? giroY / pasos : 0;
      pendienteX = 0;
      pendienteY = 0;
    } else {
      const objetivo = quieto ? 0 : GIRO_SOLO;
      velocidadInclinacion *= arrastre.inercia ** pasos;
      velocidadRotacion = quieto
        ? velocidadRotacion * arrastre.inercia ** pasos
        : velocidadRotacion + (objetivo - velocidadRotacion) * Math.min(1, arrastre.retornoGiroSolo * pasos);
      rotacion += velocidadRotacion * pasos;
      inclinacion += velocidadInclinacion * pasos;
    }
    inclinacion = Math.max(-INCLINACION_MAXIMA, Math.min(INCLINACION_MAXIMA, inclinacion));

    // Quieto, la inclinación del mouse queda donde estaba y el cubo no reacciona al cursor.
    const suavizado = Math.min(1, arrastre.mouse.suavizado * pasos);
    const suavizadoCursor = Math.min(1, cursor.suavizado * pasos);
    if (!quieto) {
      mouseX += (objetivoMouseX - mouseX) * suavizado;
      mouseY += (objetivoMouseY - mouseY) * suavizado;
      cursorSuave.lerp(cursorObjetivo, suavizadoCursor);
      direccionSuave.lerp(direccionObjetivo, suavizadoCursor).normalize();
    }
    const fuerzaObjetivo = sobreCubo && !quieto && !puntero ? 1 : 0;
    fuerzaCursor += (fuerzaObjetivo - fuerzaCursor) * suavizadoCursor;
    if (Math.abs(fuerzaObjetivo - fuerzaCursor) < DIFERENCIA_MINIMA) fuerzaCursor = fuerzaObjetivo;
    const cercaniaMeta = quieto || puntero ? 0 : cercaniaObjetivo;
    cercania += (cercaniaMeta - cercania) * Math.min(1, vibracion.suavizado * pasos);
    if (Math.abs(cercaniaMeta - cercania) < DIFERENCIA_MINIMA) cercania = cercaniaMeta;
    if (grilla) {
      grilla.atenuar(fuerzaCursor);
      grillaCambiando = grilla.avanzar(dtMs, pasos);
    }

    cuboMalla.grupo.rotation.set(
      inclinacion + mouseY * MOUSE_Y,
      rotacion + mouseX * MOUSE_X,
      0,
    );
  };

  const progresoEntrada = (ahora: number): number => {
    if (!conEntrada) return 1;
    if (inicioEntrada < 0) inicioEntrada = ahora;
    return Math.min(1, (ahora - inicioEntrada) / DURACION_ENTRADA_MS);
  };

  const actualizarVideo = (quieto: boolean, pasaje: number): void => {
    // Con cursor, V01 avanza mientras está encima. Con el dedo no hay "encima": corre solo.
    const abierta = pasaje > apertura.miniatura.videoDesde;
    miniatura.reproducir(abierta && !quieto && (sobreMiniatura || !conCursor));
  };

  const dibujarCuadro = (ahora: number): void => {
    cuadro = 0;
    contarCuadro?.(ahora);
    const dtMs = anterior > 0 ? Math.min(DT_MAXIMO_MS, ahora - anterior) : MS_POR_CUADRO;
    anterior = ahora;
    const quieto = estaQuieto();
    // Con movimiento reducido el cubo no se abre ni viaja: el CSS lo funde con A01.
    const fundido = esFundido();
    const abierta = fundido ? 0 : recorrido.apertura;
    const pasaje = fundido ? 0 : recorrido.pasaje;
    // La miniatura se ve desde el pasaje a S03 hasta que S03 termina.
    const conMiniatura = pasaje * (1 - recorrido.deja);

    avanzar(dtMs, quieto);
    escena.fijarZona(ubicarZona());
    escena.centrar(fundido ? 0 : recorrido.centrado);
    ubicarEnPantalla(abierta);
    estadoCubo.segundos = segundos;
    estadoCubo.entrada = quieto ? 1 : progresoEntrada(ahora);
    estadoCubo.apertura = abierta;
    estadoCubo.aperturaPiezas = fundido ? 0 : recorrido.aperturaPiezas;
    estadoCubo.armado = recorrido.armado;
    estadoCubo.fuerzaCursor = fuerzaCursor;
    estadoCubo.cercania = cercania;
    estadoCubo.profundidad = escena.distanciaCamara;
    cuboMalla.actualizar(estadoCubo);

    // El cursor enciende el interior solo con el cubo armado: abierto ya está a la vista.
    const interior = suavizar(fuerzaCursor) * (1 - suavizar(abierta));
    const extraNebulosa =
      controlesNebulosa.intensidadCursor * interior + controlesNebulosa.intensidadContacto * recorrido.contacto;
    nebulosa.actualizar(segundos, abierta, abierta * conMiniatura, escena.orientacionCamara, extraNebulosa);
    chispas?.actualizar(segundos, interior, escena.escalaPuntos);
    escena.mirarCamara(miniatura.malla);
    miniatura.actualizar(conMiniatura, anchoMiniatura * PROPORCION_MINIATURA);
    escena.iluminarNucleo(
      abierta,
      fuerzaCursor * cursor.luz +
        recorrido.contacto * nucleo.luz.extraContacto -
        apertura.miniatura.atenuar * conMiniatura,
    );
    actualizarVideo(quieto, conMiniatura);
    // Quieto, el grano no cambia entre cuadros.
    escena.dibujar(quieto ? 0 : segundos);

    const conInercia =
      Math.abs(velocidadRotacion) > VELOCIDAD_MINIMA ||
      Math.abs(velocidadInclinacion) > VELOCIDAD_MINIMA;
    const cambiandoRitmo = Math.abs(ritmoObjetivo - ritmo) > DIFERENCIA_MINIMA;
    const reaccionando = fuerzaCursor > 0 && fuerzaCursor < 1;
    const sigue =
      !quieto ||
      puntero !== null ||
      conInercia ||
      cambiandoRitmo ||
      reaccionando ||
      grillaCambiando ||
      miniatura.reproduciendo;
    if (sigue && !document.hidden) cuadro = requestAnimationFrame(dibujarCuadro);
    else anterior = 0;
  };

  function pedirCuadro(): void {
    if (cuadro === 0 && !document.hidden) cuadro = requestAnimationFrame(dibujarCuadro);
  }

  /** El clic en el cubo lleva a S02 solo desde S01: más abajo el cubo ya pasó por ahí. */
  const enS01 = (): boolean => recorrido.apertura < ARMADO_HASTA && recorrido.pasaje < ARMADO_HASTA;

  const enCanvas = (evento: PointerEvent): { x: number; y: number; ancho: number; alto: number } => {
    const rect = canvas.getBoundingClientRect();
    return { x: evento.clientX - rect.left, y: evento.clientY - rect.top, ancho: rect.width, alto: rect.height };
  };

  const tocaMiniatura = (evento: PointerEvent): boolean => {
    if (!miniatura.activa) return false;
    const { x, y, ancho, alto } = enCanvas(evento);
    return escena.toca(x, y, ancho, alto, miniatura.malla, (u, v) => miniatura.contiene(u, v));
  };

  /** Con la caja del cursor, guarda dónde entra el rayo y hacia dónde va. */
  const tocaCubo = (evento: PointerEvent, caja: Box3 = cajaCursor): boolean => {
    const { x, y, ancho, alto } = enCanvas(evento);
    if (caja === cajaCursor) {
      return escena.tocaCaja(x, y, ancho, alto, cuboMalla.grupo, caja, cursorObjetivo, direccionObjetivo);
    }
    return escena.tocaCaja(x, y, ancho, alto, cuboMalla.grupo, caja, puntoDescartado);
  };

  /** De 0 a 1: 1 con el cursor sobre el cubo, 0 a `vibracion.alcance` del borde o más lejos. */
  const medirCercania = (evento: PointerEvent): number => {
    const { x, y, ancho, alto } = enCanvas(evento);
    const distancia = escena.distanciaRayo(x, y, ancho, alto, cuboMalla.grupo, puntoCercano);
    const afuera = Math.min(1, Math.max(0, (distancia - mitadCaja) / vibracion.alcance));
    return 1 - suavizar(afuera);
  };

  const alApretar = (evento: PointerEvent): void => {
    if (!evento.isPrimary) return;
    puntero = {
      id: evento.pointerId,
      x: evento.clientX,
      y: evento.clientY,
      inicioX: evento.clientX,
      inicioY: evento.clientY,
      esTactil: evento.pointerType === 'touch',
    };
    canvas.setPointerCapture(evento.pointerId);
    pedirCuadro();
  };

  const alMover = (evento: PointerEvent): void => {
    if (evento.pointerType === 'mouse') {
      objetivoMouseX = (evento.clientX / window.innerWidth) * 2 - 1;
      objetivoMouseY = (evento.clientY / window.innerHeight) * 2 - 1;
      if (!estaQuieto()) pedirCuadro();
      if (grilla) {
        const { x, y } = enCanvas(evento);
        grilla.apuntar(x, y);
        grilla.mostrar(!estaQuieto());
        pedirCuadro();
      }

      const sobreCanvas = !puntero && evento.target === canvas;
      const encima = sobreCanvas && tocaMiniatura(evento);
      if (encima !== sobreMiniatura) {
        sobreMiniatura = encima;
        pedirCuadro();
      }
      // El cubo armado reacciona al cursor. Al empezar a tocarlo, el punto salta sin suavizar.
      const antes = sobreCubo;
      sobreCubo = sobreCanvas && recorrido.apertura < 1 && tocaCubo(evento);
      cercaniaObjetivo = sobreCanvas && recorrido.apertura < 1 ? medirCercania(evento) : 0;
      if (sobreCubo && !antes && fuerzaCursor === 0) {
        cursorSuave.copy(cursorObjetivo);
        direccionSuave.copy(direccionObjetivo);
      }
      if (sobreCubo !== antes || sobreCubo) pedirCuadro();
      // La miniatura y el cubo armado son clicables: la mano en lugar de la de arrastrar.
      const cuboClicable = sobreCubo && accionCubo !== null && enS01() && tocaCubo(evento, cajaClic);
      canvas.classList.toggle('sobre-enlace', encima || cuboClicable);
    }
    if (!puntero || evento.pointerId !== puntero.id) return;
    pendienteX += evento.clientX - puntero.x;
    // Con el dedo solo cuenta lo horizontal: lo vertical es scroll.
    if (!puntero.esTactil) pendienteY += evento.clientY - puntero.y;
    puntero.x = evento.clientX;
    puntero.y = evento.clientY;
    pedirCuadro();
  };

  const alSalir = (): void => {
    cercaniaObjetivo = 0;
    if (!sobreCubo) return;
    sobreCubo = false;
    pedirCuadro();
  };

  /** El cursor salió de la ventana: la grilla se va. */
  const alSalirDeVentana = (evento: PointerEvent): void => {
    if (evento.relatedTarget !== null || !grilla) return;
    grilla.mostrar(false);
    pedirCuadro();
  };

  const alSoltar = (evento: PointerEvent): void => {
    if (!puntero || evento.pointerId !== puntero.id) return;
    const movido = Math.hypot(evento.clientX - puntero.inicioX, evento.clientY - puntero.inicioY);
    puntero = null;
    pedirCuadro();
    if (evento.type !== 'pointerup' || movido >= TOLERANCIA_CLIC) return;
    // Un clic (no un arrastre) sobre la miniatura abre el proyecto; sobre el cubo armado, baja a S02.
    if (tocaMiniatura(evento)) {
      window.location.assign(opciones.enlace);
    } else if (accionCubo && enS01() && tocaCubo(evento, cajaClic)) {
      accionCubo();
    }
  };

  const alCambiarVisibilidad = (): void => {
    if (document.hidden) {
      cancelAnimationFrame(cuadro);
      cuadro = 0;
      anterior = 0;
      miniatura.reproducir(false);
    } else {
      pedirCuadro();
    }
  };

  const alPerderContexto = (evento: Event): void => {
    evento.preventDefault();
    cancelAnimationFrame(cuadro);
    cuadro = 0;
    miniatura.reproducir(false);
    marcarSinWebgl(new Error('Se perdió el contexto WebGL'));
  };

  const observadorTamano = new ResizeObserver(encuadrar);
  observadorTamano.observe(canvas);
  observadorTamano.observe(lugar);
  if (opciones.textoEnfoque) observadorTamano.observe(opciones.textoEnfoque);
  if (lugarProceso) observadorTamano.observe(lugarProceso);
  if (lugarContacto) observadorTamano.observe(lugarContacto);
  // El lugar del cubo depende del alto del texto: se mide de nuevo con las fuentes cargadas.
  document.fonts.ready.then(encuadrar, (error: unknown) => {
    console.warn('No se pudo esperar la carga de las fuentes', error);
  });

  canvas.addEventListener('pointerdown', alApretar);
  canvas.addEventListener('pointerleave', alSalir);
  document.addEventListener('pointerout', alSalirDeVentana);
  window.addEventListener('pointermove', alMover);
  window.addEventListener('pointerup', alSoltar);
  window.addEventListener('pointercancel', alSoltar);
  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  canvas.addEventListener('webglcontextlost', alPerderContexto);
  const dejarDeEscucharMovimiento = alCambiarMovimiento((quieto) => {
    // Quieto, la grilla se va; al reanudar vuelve con el próximo movimiento del mouse.
    if (quieto) grilla?.mostrar(false);
    anterior = 0;
    pedirCuadro();
  });

  encuadrar();

  return {
    fijarRecorrido(valor) {
      recorrido = valor;
      pedirCuadro();
    },
    fijarRitmo(valor) {
      ritmoObjetivo = valor;
      pedirCuadro();
    },
    cargarVideo() {
      miniatura.cargarVideo();
    },
    alTocarCubo(accion) {
      accionCubo = accion;
    },
    soltar() {
      cancelAnimationFrame(cuadro);
      observadorTamano.disconnect();
      canvas.removeEventListener('pointerdown', alApretar);
      canvas.removeEventListener('pointerleave', alSalir);
      document.removeEventListener('pointerout', alSalirDeVentana);
      window.removeEventListener('pointermove', alMover);
      window.removeEventListener('pointerup', alSoltar);
      window.removeEventListener('pointercancel', alSoltar);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      canvas.removeEventListener('webglcontextlost', alPerderContexto);
      dejarDeEscucharMovimiento();
      miniatura.soltar();
      nebulosa.soltar();
      grilla?.soltar();
      chispas?.soltar();
      cuboMalla.soltar();
      escena.soltar();
    },
  };
}
