/**
 * El cubo del inicio: un solo canvas fijo para todo el inicio.
 * Prueba "Entrar al cubo": el scroll lleva la cámara por una curva (viaje.ts).
 * S01: armado a la derecha. Respira, gira solo y se arrastra. Con el cursor encima se abre un cráter
 * que deja ver la nebulosa y las chispas de adentro. Un clic lo lleva a S02.
 * Con mouse, una grilla en el fondo aparece alrededor del cursor.
 * Entrada: el cubo queda de frente, se abre un pasillo y la cámara entra.
 * S02 a S04: adentro, con la luz del núcleo. El cursor inclina apenas la mirada.
 * S05: la cámara sale por atrás, rodea el cubo y vuelve al plano del hero. El pasillo se cierra.
 * Quieto (pausa o movimiento reducido): armado, sin respirar ni girar solo. El arrastre y el
 * recorrido siguen respondiendo, y solo se dibuja mientras algo cambia.
 */
import { Box3, Matrix4, Quaternion, Vector2, Vector3, Vector4 } from 'three';
import { Cubo, type UbicacionPared } from './cubo';
import { ImagenProyecto, recorteImagen } from './pared';
import { Nebulosa } from './nebulosa';
import { Grilla } from './grilla';
import { Chispas } from './chispas';
import { Universo } from './universo';
import { cubo, escena as controlesEscena } from '../config/controles';
import { Escena, ESCALA_CUBO, type Zona } from './escena';
import { Viaje, type FasesViaje } from './viaje';
import { alCambiarMovimiento, esFundido, estaQuieto } from '../lib/movimiento';
import { capas as capasPasos, luces as lucesIdeas } from '../lib/luces';

const {
  piezas,
  arrastre,
  entrada,
  respiracion,
  pared,
  cursor,
  vibracion,
  carga: controlesCarga,
  orbita: controlesOrbita,
  memoria: controlesMemoria,
  estela: controlesEstela,
  nucleo,
  nebulosa: controlesNebulosa,
  viaje: controlesViaje,
} = cubo;
const CUARTO_DE_VUELTA = Math.PI / 2;
const luzCursor = controlesEscena.luz.cursor;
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
/** Hasta este avance de S02 el cubo cuenta como el de S01: el clic lleva a S02. */
const ARMADO_HASTA = 0.5;
/** Con la pared así de formada y cerrada, la imagen se puede tocar para abrir el proyecto. */
const IMAGEN_TOCABLE = 0.5;

// controles.ts usa grados y segundos; acá se pasa a radianes por cuadro de 16 ms.
const RADIANES = Math.PI / 180;
const INCLINACION_INICIAL = arrastre.inclinacionInicial * RADIANES;
const ROTACION_INICIAL = arrastre.rotacionInicial * RADIANES;
const INCLINACION_MAXIMA = arrastre.inclinacionMax * RADIANES;
const GIRO_SOLO = ((arrastre.giroSolo * RADIANES) / 1000) * MS_POR_CUADRO;
const SENSIBILIDAD = arrastre.sensibilidad * RADIANES;
const MOUSE_X = arrastre.mouse.x * RADIANES;
const MOUSE_Y = arrastre.mouse.y * RADIANES;
const GIRO_TELEFONO_X = arrastre.giroscopio.x * RADIANES;
const GIRO_TELEFONO_Y = arrastre.giroscopio.y * RADIANES;
const DURACION_ENTRADA_MS = entrada.duration * 1000;
const ESPERA_CARGA_MS = controlesCarga.espera * 1000;
const DURACION_CARGA_MS = controlesCarga.duracion * 1000;
const VUELTA_CARGA_MS = controlesCarga.vuelta * 1000;
const VUELTA_MEMORIA_MS = controlesMemoria.vuelta * 1000;
const FUNDIDO_LUZ_MS = luzCursor.fundido * 1000;
const FUNDIDO_PLANO_MS = controlesViaje.quieto.fundido * 1000;
/** Cuánto se corre el centro del giroscopio hacia la posición actual, por lectura: el teléfono se recentra solo. */
const RECENTRAR_GIROSCOPIO = 0.002;
/** Debajo de esta carga, soltar es un clic y no un estallido. */
const CARGA_MINIMA = 0.02;
const CAMBIO_RITMO_MS = respiracion.cambioRitmo * 1000;

export interface OpcionesInicio {
  /** A01 y V01 del proyecto que muestra S03. */
  imagen: string;
  video: string;
  videoCelular: string;
  /** Página del proyecto: la abre el clic en la imagen de la pared. */
  enlace: string;
}

/** Lo que maneja el scroll. */
export interface Recorrido {
  /** Scroll suavizado (scrub de ScrollTrigger), en píxeles. */
  scroll: number;
  /** Velocidad del scroll, en pantallas por segundo. Positiva bajando. */
  velocidad: number;
}

/** iOS pide permiso para leer la inclinación del teléfono. */
interface OrientacionConPermiso {
  requestPermission?: () => Promise<'granted' | 'denied'>;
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

const limitar = (valor: number, minimo: number, maximo: number): number =>
  Math.min(maximo, Math.max(minimo, valor));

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
  const columnas = esComputadora ? pared.columnas.computadora : pared.columnas.celular;
  const filas = esComputadora ? pared.filas.computadora : pared.filas.celular;
  const recorteVideo = recorteImagen(columnas, filas, new Vector4());
  let escena: Escena;
  let cuboMalla: Cubo;
  let imagenProyecto: ImagenProyecto;
  let nebulosa: Nebulosa;
  let universo: Universo;
  // Grilla y chispas solo con mouse: en el celular no hay cursor que las muestre.
  let grilla: Grilla | null = null;
  let chispas: Chispas | null = null;
  try {
    escena = new Escena(canvas, esComputadora);
    imagenProyecto = new ImagenProyecto(
      opciones.imagen,
      esComputadora ? opciones.video : opciones.videoCelular,
      () => pedirCuadro(),
    );
    cuboMalla = new Cubo(
      esComputadora ? piezas.cantidad.computadora : piezas.cantidad.celular,
      esComputadora ? piezas.segmentosBisel.computadora : piezas.segmentosBisel.celular,
      esComputadora,
      columnas,
      filas,
      imagenProyecto.uniforme,
    );
    cuboMalla.usarEntorno(escena.entorno);
    nebulosa = new Nebulosa();
    universo = new Universo(esComputadora);
    escena.agregar(universo.grupo);
    escena.agregarEnCubo(cuboMalla.grupo);
    escena.agregarEnCubo(nebulosa.grupo);
    if (conCursor) {
      if (controlesEscena.grilla.activa) {
        grilla = new Grilla();
        escena.agregar(grilla.malla);
      }
      chispas = new Chispas();
      escena.agregarEnCubo(chispas.puntos);
    }
  } catch (error) {
    marcarSinWebgl(error);
    return null;
  }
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
  let recorrido: Recorrido = { scroll: 0, velocidad: 0 };
  // El viaje de la cámara, atado a los bordes de cada escena.
  const viaje = new Viaje();
  const escenasViaje: Record<string, HTMLElement | null> = {
    enfoque: document.querySelector<HTMLElement>('[data-escena="enfoque"]'),
    proyectos: document.querySelector<HTMLElement>('[data-escena="proyectos"]'),
    proceso: document.querySelector<HTMLElement>('[data-escena="proceso"]'),
    contacto: document.querySelector<HTMLElement>('[data-escena="contacto"]'),
  };
  const fasesViaje: FasesViaje = { alinear: 0, pasillo: 0, adentro: 0, contacto: 0, pared: 0, deja: 0 };
  let avanceViaje = 0;
  const posicionCamara = new Vector3();
  const miraCamara = new Vector3();
  let miradaX = 0;
  let miradaY = 0;
  /** Giro al que llega el cubo al quedar de frente: el cuarto de vuelta más cercano. null en el hero. */
  let giroDeFrente: number | null = null;
  let zonaInicio: Zona = medirZona(lugar);
  // Rectángulo de la pared en la pantalla, en píxeles: para el clic y la transición al proyecto.
  const rectPared: Zona = { x: 0, y: 0, ancho: 0, alto: 0 };
  const ubicacionPared: UbicacionPared = {
    centro: new Vector3(),
    derecha: new Vector3(),
    arriba: new Vector3(),
    atras: new Vector3(0, 0, -1),
    orientacion: new Quaternion(),
    celda: 1,
    origen: [0, 0, 0],
  };
  const esquina = new Vector3();
  const enPantalla = new Vector2();
  const valoresLuces = lucesIdeas.map(() => 0);
  const valoresCapas = capasPasos.map(() => 0);
  // Movimiento reducido: el plano fijo que se ve (avance en la curva) y si está en un fundido.
  let planoMostrado = -1;
  let cambiandoPlano = false;
  const posicionNucleo = new Vector3();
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
  let sobreImagen = false;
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
  // Mantener apretado: momento en que se apretó sobre el cubo (−1 sin apretar) y la carga.
  let apretadoDesde = -1;
  let carga = 0;
  let estallido: { desde: number; fuerza: number } | null = null;
  let pulso = 0;
  let memoria = 0;
  let orbita = 0;
  // Luz del cursor: dónde está en pantalla, suavizado, y cuánto está encendida.
  let luzX = 0;
  let luzY = 0;
  let luzObjetivoX = 0;
  let luzObjetivoY = 0;
  let mouseEnVentana = false;
  let luzFuerza = 0;
  // Inclinación del teléfono.
  let telefonoX = 0;
  let telefonoY = 0;
  let telefonoObjetivoX = 0;
  let telefonoObjetivoY = 0;
  let centroTelefono: { beta: number; gamma: number } | null = null;
  let giroscopioPedido = false;
  let explorandoImagen = false;
  let pendienteX = 0;
  let pendienteY = 0;
  let cuadro = 0;
  let anterior = 0;

  const estadoCubo = {
    segundos: 0,
    entrada: 1,
    pared: 0,
    paredDeja: 0,
    luces: valoresLuces,
    capas: valoresCapas,
    neutro: 0,
    fundido: false,
    ubicacionPared,
    cursor: cursorSuave,
    direccionCursor: direccionSuave,
    fuerzaCursor: 0,
    cercania: 0,
    puntoCercano,
    pulso: 0,
    memoria: 0,
    estela: 0,
    orbita: 0,
    fuerzaOrbita: 0,
    pasillo: 0,
    camara: posicionCamara,
  };

  const encuadrar = (): void => {
    zonaInicio = medirZona(lugar);
    escena.encuadrar(canvas.clientWidth, canvas.clientHeight, zonaInicio);
    viaje.medir(escena.posicionInicio, escenasViaje);
    ubicarPared();
    grilla?.encuadrar(canvas.clientHeight, escena.pixeles);
    pedirCuadro();
  };

  /**
   * La pared de S03, delante de la cámara del núcleo (cubo.pared): de frente a ella, corrida a la
   * derecha del texto en computadora y arriba en el celular.
   */
  const ubicarPared = (): void => {
    viaje.punto('nucleo', posicionCamara, miraCamara);
    const orientacion = ubicacionPared.orientacion.setFromRotationMatrix(
      new Matrix4().lookAt(posicionCamara, miraCamara, new Vector3(0, 1, 0)),
    );
    const { derecha, arriba, atras, centro } = ubicacionPared;
    const ancho = esComputadora ? pared.ancho.computadora : pared.ancho.celular;
    const [corridaX, corridaY] = esComputadora ? pared.centro.computadora : pared.centro.celular;
    const celda = ancho / columnas;
    ubicacionPared.celda = celda;
    derecha.set(1, 0, 0).applyQuaternion(orientacion);
    arriba.set(0, 1, 0).applyQuaternion(orientacion);
    atras.set(0, 0, -1).applyQuaternion(orientacion);
    centro
      .copy(posicionCamara)
      .addScaledVector(atras, pared.distancia)
      .addScaledVector(derecha, corridaX)
      .addScaledVector(arriba, corridaY);
    ubicacionPared.origen = [
      centro.x + atras.x * pared.origen,
      centro.y + atras.y * pared.origen,
      centro.z + atras.z * pared.origen,
    ];
    derecha.multiplyScalar(celda);
    arriba.multiplyScalar(celda);
  };

  /** Rectángulo de la pared en la pantalla, con la cámara de este cuadro. */
  const medirPared = (): void => {
    let izquierda = Number.POSITIVE_INFINITY;
    let derecha = Number.NEGATIVE_INFINITY;
    let arriba = Number.POSITIVE_INFINITY;
    let abajo = Number.NEGATIVE_INFINITY;
    for (const [lado, alto] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      esquina
        .copy(ubicacionPared.centro)
        .addScaledVector(ubicacionPared.derecha, (lado * columnas) / 2)
        .addScaledVector(ubicacionPared.arriba, (alto * filas) / 2);
      escena.aPantalla(esquina, enPantalla);
      izquierda = Math.min(izquierda, enPantalla.x);
      derecha = Math.max(derecha, enPantalla.x);
      arriba = Math.min(arriba, enPantalla.y);
      abajo = Math.max(abajo, enPantalla.y);
    }
    rectPared.x = izquierda;
    rectPared.y = arriba;
    rectPared.ancho = derecha - izquierda;
    rectPared.alto = abajo - arriba;
  };

  /** @param alinear de 0 a 1: el cubo deja de girar solo y queda de frente a la cámara. */
  const avanzar = (dtMs: number, quieto: boolean, alinear: number): void => {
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
      const objetivo = quieto || alinear > 0 ? 0 : GIRO_SOLO;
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
    avanzarCarga(dtMs, quieto);
    // Órbita: gira mientras el cursor está cerca; al irse, desanda el giro de a poco.
    if (quieto) {
      orbita = 0;
    } else {
      const segundosCuadro = dtMs / 1000;
      orbita += segundosCuadro * controlesOrbita.velocidad * cercania;
      orbita -= orbita * (1 - cercania) * Math.min(1, segundosCuadro / controlesOrbita.retorno);
      if (Math.abs(orbita) < DIFERENCIA_MINIMA && cercania === 0) orbita = 0;
    }
    // Arrastre fuerte: las piezas corridas vuelven de a poco. Quieto, vuelven ya.
    memoria = quieto ? 0 : Math.max(0, memoria - dtMs / VUELTA_MEMORIA_MS);

    // Luz del cursor: sigue al cursor y se enciende o apaga de a poco.
    const luzMeta = conCursor && mouseEnVentana && !quieto && alinear < 1 ? 1 - alinear : 0;
    const pasoLuz = dtMs / FUNDIDO_LUZ_MS;
    luzFuerza = luzMeta > luzFuerza ? Math.min(luzMeta, luzFuerza + pasoLuz) : Math.max(luzMeta, luzFuerza - pasoLuz);
    const seguirLuz = Math.min(1, luzCursor.seguimiento * pasos);
    luzX += (luzObjetivoX - luzX) * seguirLuz;
    luzY += (luzObjetivoY - luzY) * seguirLuz;

    if (!quieto) {
      const seguirTelefono = Math.min(1, arrastre.giroscopio.suavizado * pasos);
      telefonoX += (telefonoObjetivoX - telefonoX) * seguirTelefono;
      telefonoY += (telefonoObjetivoY - telefonoY) * seguirTelefono;
    }

    // Al entrar, el cubo gira hasta el cuarto de vuelta más cercano: queda una cara de frente.
    const giroX = inclinacion + mouseY * MOUSE_Y + telefonoY * GIRO_TELEFONO_Y;
    const giroY = rotacion + mouseX * MOUSE_X + telefonoX * GIRO_TELEFONO_X;
    if (alinear <= 0) giroDeFrente = null;
    else giroDeFrente ??= Math.round(giroY / CUARTO_DE_VUELTA) * CUARTO_DE_VUELTA;
    const meta = giroDeFrente ?? giroY;
    cuboMalla.grupo.rotation.set(giroX * (1 - alinear), giroY + (meta - giroY) * alinear, 0);

    // Adentro, el cursor inclina apenas la mirada.
    const seguirMirada = Math.min(1, controlesViaje.mirada.suavizado * pasos);
    if (!quieto) {
      miradaX += (objetivoMouseX - miradaX) * seguirMirada;
      miradaY += (objetivoMouseY - miradaY) * seguirMirada;
    }
  };

  /**
   * Mantener apretado el cubo: después de `espera`, se carga. Al soltar estalla: primero se
   * separa rápido y después vuelve, sin rebote. `pulso` es lo que se suma a la distancia al centro.
   */
  const avanzarCarga = (dtMs: number, quieto: boolean): void => {
    const ahora = performance.now();
    if (apretadoDesde >= 0 && !quieto) {
      carga = limitar((ahora - apretadoDesde - ESPERA_CARGA_MS) / DURACION_CARGA_MS, 0, 1);
    } else if (carga > 0) {
      // Se dejó de cargar sin estallar (arrastre o pausa): se descarga de a poco.
      carga = Math.max(0, carga - dtMs / DURACION_CARGA_MS);
    }
    if (estallido && !quieto) {
      const t = (ahora - estallido.desde) / VUELTA_CARGA_MS;
      if (t >= 1) {
        estallido = null;
        pulso = 0;
      } else {
        const sale = suavizar(Math.min(1, t / controlesCarga.pico));
        const vuelve = suavizar(limitar((t - controlesCarga.pico) / (1 - controlesCarga.pico), 0, 1));
        pulso =
          estallido.fuerza * (-controlesCarga.contraer * (1 - sale) + controlesCarga.expandir * sale * (1 - vuelve));
      }
    } else {
      estallido = null;
      pulso = -controlesCarga.contraer * suavizar(carga);
    }
  };

  /** Suelta la carga: si alcanzó a cargarse, estalla. Devuelve si estalló (entonces no es un clic). */
  const soltarCarga = (): boolean => {
    const habiaCarga = apretadoDesde >= 0 && carga > CARGA_MINIMA;
    apretadoDesde = -1;
    if (!habiaCarga) return false;
    estallido = { desde: performance.now(), fuerza: suavizar(carga) };
    carga = 0;
    return true;
  };

  const progresoEntrada = (ahora: number): number => {
    if (!conEntrada) return 1;
    if (inicioEntrada < 0) inicioEntrada = ahora;
    return Math.min(1, (ahora - inicioEntrada) / DURACION_ENTRADA_MS);
  };

  const dibujarCuadro = (ahora: number): void => {
    cuadro = 0;
    contarCuadro?.(ahora);
    const dtMs = anterior > 0 ? Math.min(DT_MAXIMO_MS, ahora - anterior) : MS_POR_CUADRO;
    anterior = ahora;
    const quieto = estaQuieto();
    // Movimiento reducido: la pared se arma igual con el scroll, pero fundida, sin arco ni giros.
    const fundido = esFundido();

    avanceViaje = fundido ? avanceQuieto() : viaje.avance(recorrido.scroll);
    if (!fundido && planoMostrado >= 0) soltarPlanos();
    const fasesCamara = viaje.fases(avanceViaje, recorrido.scroll, fasesViaje);
    const libre = 1 - fasesCamara.alinear;
    avanzar(dtMs, quieto, fasesCamara.alinear);
    viaje.camara(avanceViaje, posicionCamara, miraCamara);
    const grados = controlesViaje.mirada.grados * fasesCamara.adentro;
    escena.ubicarCamara(posicionCamara, miraCamara, miradaX * grados, miradaY * grados);
    escena.fijarAdentro(fasesCamara.adentro);
    cuboMalla.fijarReflejos(1 + (controlesViaje.adentro.reflejos - 1) * fasesCamara.adentro);
    estadoCubo.segundos = segundos;
    estadoCubo.entrada = quieto ? 1 : progresoEntrada(ahora);
    estadoCubo.pared = fasesCamara.pared;
    estadoCubo.paredDeja = fasesCamara.deja;
    lucesIdeas.forEach((luz, orden) => {
      valoresLuces[orden] = luz.valor;
    });
    capasPasos.forEach((capa, orden) => {
      valoresCapas[orden] = capa.valor;
    });
    estadoCubo.neutro = controlesViaje.adentro.neutro * fasesCamara.adentro;
    estadoCubo.pasillo = fasesCamara.pasillo;
    estadoCubo.fundido = fundido;
    estadoCubo.fuerzaCursor = fuerzaCursor;
    estadoCubo.cercania = (vibracion.conCursor ? cercania : 0) + suavizar(carga) * controlesCarga.temblor;
    estadoCubo.pulso = pulso;
    estadoCubo.memoria = memoria;
    estadoCubo.orbita = orbita;
    estadoCubo.fuerzaOrbita = controlesOrbita.activa ? cercania : 0;
    estadoCubo.estela = quieto ? 0 : limitar(recorrido.velocidad / controlesEstela.referencia, -1, 1) * libre;
    cuboMalla.actualizar(estadoCubo);
    const fases = cuboMalla.fasesPared;
    if (fases.forma > 0) medirPared();

    // El cursor enciende el interior solo con el cubo armado.
    const interior = suavizar(fuerzaCursor) * (1 - suavizar(fases.forma));
    const extraNebulosa =
      controlesNebulosa.intensidadCursor * interior + controlesNebulosa.intensidadContacto * fasesCamara.contacto;
    const nebulosaAdentro = 1 + (controlesViaje.adentro.nebulosa - 1) * fasesCamara.adentro;
    nebulosa.actualizar(segundos, (1 - fases.forma) * nebulosaAdentro, escena.orientacionCamara, extraNebulosa);
    chispas?.actualizar(segundos, interior, escena.escalaPuntos * ESCALA_CUBO);
    universo.actualizar(
      segundos,
      interpolar(1, controlesViaje.universo.adentro, fasesCamara.adentro),
      escena.escalaPuntos,
      escena.pixeles,
    );
    escena.fijarHumo(
      interpolar(controlesViaje.humo.afuera, controlesViaje.humo.adentro, fasesCamara.adentro),
      segundos,
    );

    // Núcleo: en el centro del cubo. Adentro, más fuerte y con más alcance.
    const enCubo =
      nucleo.luz.intensity *
      (1 +
        fuerzaCursor * cursor.luz +
        suavizar(carga) * controlesCarga.luz +
        fasesCamara.contacto * controlesViaje.contacto.nucleo);
    escena.iluminarNucleo(
      interpolar(enCubo, controlesViaje.adentro.nucleo, fasesCamara.adentro),
      posicionNucleo,
      interpolar(nucleo.luz.distance * ESCALA_CUBO, controlesViaje.adentro.distanciaNucleo, fasesCamara.adentro),
    );
    escena.iluminarCursor(luzX, luzY, canvas.clientWidth, canvas.clientHeight, suavizar(luzFuerza));
    // V01 corre solo con la pared a la vista y la imagen girada; con el cursor encima, lo maneja el cursor.
    imagenProyecto.reproducir(fases.forma > pared.video.desde && fases.giro > 0 && !quieto);
    // Quieto, el grano no cambia entre cuadros.
    escena.dibujar(quieto ? 0 : segundos);

    const conInercia =
      Math.abs(velocidadRotacion) > VELOCIDAD_MINIMA ||
      Math.abs(velocidadInclinacion) > VELOCIDAD_MINIMA;
    const cambiandoRitmo = Math.abs(ritmoObjetivo - ritmo) > DIFERENCIA_MINIMA;
    const reaccionando =
      (fuerzaCursor > 0 && fuerzaCursor < 1) ||
      (luzFuerza > 0 && luzFuerza < 1) ||
      carga > 0 ||
      estallido !== null;
    const sigue =
      !quieto ||
      puntero !== null ||
      conInercia ||
      cambiandoRitmo ||
      reaccionando ||
      grillaCambiando ||
      imagenProyecto.reproduciendo;
    if (sigue && !document.hidden) cuadro = requestAnimationFrame(dibujarCuadro);
    else anterior = 0;
  };

  /**
   * Movimiento reducido: sin viaje. Un plano fijo por escena; al cambiar de escena, el canvas se
   * apaga, cambia el plano y vuelve. Devuelve el avance del plano que se ve.
   */
  const avanceQuieto = (): number => {
    const plano = viaje.plano(window.scrollY);
    if (planoMostrado < 0) planoMostrado = plano;
    if (plano !== planoMostrado && !cambiandoPlano) {
      cambiandoPlano = true;
      canvas.style.transition = `opacity ${FUNDIDO_PLANO_MS}ms linear`;
      canvas.style.opacity = '0';
      window.setTimeout(() => {
        if (!cambiandoPlano) return;
        planoMostrado = viaje.plano(window.scrollY);
        canvas.style.opacity = '1';
        pedirCuadro();
        window.setTimeout(() => {
          cambiandoPlano = false;
          // Si mientras volvía se pasó a otra escena, cambia de nuevo.
          pedirCuadro();
        }, FUNDIDO_PLANO_MS);
      }, FUNDIDO_PLANO_MS);
    }
    return planoMostrado;
  };

  /** Al reanudar el movimiento, la cámara vuelve a seguir el scroll. */
  const soltarPlanos = (): void => {
    planoMostrado = -1;
    cambiandoPlano = false;
    canvas.style.removeProperty('transition');
    canvas.style.removeProperty('opacity');
  };

  function pedirCuadro(): void {
    if (cuadro === 0 && !document.hidden) cuadro = requestAnimationFrame(dibujarCuadro);
  }

  /** El clic en el cubo lleva a S02 solo desde S01: más abajo la cámara ya entró. */
  const enS01 = (): boolean => viaje.enHero(avanceViaje);

  /** El cubo reacciona al cursor y se arrastra solo en el hero. */
  const esCubo = (): boolean => enS01() && cuboMalla.fasesPared.forma < ARMADO_HASTA;

  const enCanvas = (evento: PointerEvent): { x: number; y: number; ancho: number; alto: number } => {
    const rect = canvas.getBoundingClientRect();
    return { x: evento.clientX - rect.left, y: evento.clientY - rect.top, ancho: rect.width, alto: rect.height };
  };

  /** Posición en el video (0 a 1) del último punto tocado de la imagen. */
  let posicionVideo = 0.5;
  /** Si el puntero está sobre la imagen de la pared, ya formada y cerrada. */
  const tocaImagen = (evento: PointerEvent): boolean => {
    const fases = cuboMalla.fasesPared;
    if (fases.forma < 1 - DIFERENCIA_MINIMA || fases.cierre < IMAGEN_TOCABLE) return false;
    const { x, y } = enCanvas(evento);
    const u = (x - rectPared.x) / rectPared.ancho;
    const v = (y - rectPared.y) / rectPared.alto;
    if (u < 0 || u > 1 || v < 0 || v > 1) return false;
    posicionVideo = recorteVideo.x + u * recorteVideo.z;
    return true;
  };

  /**
   * Abre el proyecto. Deja una copia de A01 en HTML justo donde está la imagen: con la
   * transición entre páginas del navegador, crece hasta el lugar que ocupa en la página nueva.
   */
  const irAlProyecto = (): void => {
    const copia = document.createElement('img');
    copia.src = opciones.imagen;
    copia.alt = '';
    copia.className = 'transicion-proyecto';
    // object-fit: en el celular la pared es 2:1 y la imagen 16:9, recortada igual que en las piezas.
    copia.style.cssText = `left:${rectPared.x}px;top:${rectPared.y}px;width:${rectPared.ancho}px;height:${rectPared.alto}px;object-fit:cover`;
    document.body.append(copia);
    // Al volver con Atrás la página puede venir de la caché, con la copia todavía puesta.
    window.addEventListener('pageshow', () => copia.remove(), { once: true });
    window.location.assign(opciones.enlace);
  };

  /** Estado para el cursor propio (lib/cursor.ts): qué hay debajo del puntero en el canvas. */
  const marcarCursor = (valor: string): void => {
    if (canvas.dataset.cursor !== valor) canvas.dataset.cursor = valor;
  };

  /** Lee la inclinación del teléfono. El primer valor es el centro; después se recentra de a poco. */
  const alInclinar = (evento: DeviceOrientationEvent): void => {
    const { beta, gamma } = evento;
    if (beta === null || gamma === null) return;
    centroTelefono ??= { beta, gamma };
    centroTelefono.beta += (beta - centroTelefono.beta) * RECENTRAR_GIROSCOPIO;
    centroTelefono.gamma += (gamma - centroTelefono.gamma) * RECENTRAR_GIROSCOPIO;
    const { rango } = arrastre.giroscopio;
    telefonoObjetivoX = limitar((gamma - centroTelefono.gamma) / rango, -1, 1);
    telefonoObjetivoY = limitar((beta - centroTelefono.beta) / rango, -1, 1);
    if (!estaQuieto()) pedirCuadro();
  };

  /** En iPhone el permiso se pide con un toque; en Android alcanza con escuchar. */
  const pedirGiroscopio = (): void => {
    if (giroscopioPedido || conCursor || !('DeviceOrientationEvent' in window)) return;
    giroscopioPedido = true;
    const constructor = DeviceOrientationEvent as unknown as OrientacionConPermiso;
    if (typeof constructor.requestPermission !== 'function') {
      window.addEventListener('deviceorientation', alInclinar);
      return;
    }
    constructor.requestPermission().then(
      (respuesta) => {
        if (respuesta === 'granted') window.addEventListener('deviceorientation', alInclinar);
      },
      (error: unknown) => console.warn('No se pudo pedir permiso para la inclinación del teléfono', error),
    );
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
    if (!evento.isPrimary || !enS01()) return;
    puntero = {
      id: evento.pointerId,
      x: evento.clientX,
      y: evento.clientY,
      inicioX: evento.clientX,
      inicioY: evento.clientY,
      esTactil: evento.pointerType === 'touch',
    };
    canvas.setPointerCapture(evento.pointerId);
    // Apretar el cubo armado empieza a cargarlo, si no se mueve.
    if (!estaQuieto() && esCubo() && tocaCubo(evento, cajaClic)) {
      apretadoDesde = performance.now();
    }
    pedirCuadro();
  };

  const alMover = (evento: PointerEvent): void => {
    if (evento.pointerType === 'mouse') {
      const punto = enCanvas(evento);
      luzObjetivoX = punto.x;
      luzObjetivoY = punto.y;
      if (!mouseEnVentana) {
        // Al entrar, la luz aparece donde está el cursor, sin viajar desde el borde.
        mouseEnVentana = true;
        luzX = punto.x;
        luzY = punto.y;
      }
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
      const encima = sobreCanvas && tocaImagen(evento);
      if (encima !== sobreImagen) {
        sobreImagen = encima;
        pedirCuadro();
      }
      // Sobre la imagen, el cursor recorre V01.
      if (encima) {
        imagenProyecto.explorar(posicionVideo);
        explorandoImagen = true;
        pedirCuadro();
      } else if (explorandoImagen) {
        imagenProyecto.explorar(null);
        explorandoImagen = false;
      }
      // El cubo armado reacciona al cursor. Al empezar a tocarlo, el punto salta sin suavizar.
      const antes = sobreCubo;
      sobreCubo = sobreCanvas && esCubo() && tocaCubo(evento);
      cercaniaObjetivo = sobreCanvas && esCubo() ? medirCercania(evento) : 0;
      if (sobreCubo && !antes && fuerzaCursor === 0) {
        cursorSuave.copy(cursorObjetivo);
        direccionSuave.copy(direccionObjetivo);
      }
      if (sobreCubo !== antes || sobreCubo) pedirCuadro();
      // La imagen y el cubo armado son clicables: la mano en lugar de la de arrastrar.
      const cuboClicable = sobreCubo && accionCubo !== null && enS01() && tocaCubo(evento, cajaClic);
      canvas.classList.toggle('sobre-enlace', encima || cuboClicable);
      marcarCursor(encima ? 'ver' : cuboClicable ? 'enlace' : sobreCubo ? 'arrastre' : '');
    }
    if (!puntero || evento.pointerId !== puntero.id) return;
    // Moverse mientras está apretado es arrastrar: no carga.
    if (
      apretadoDesde >= 0 &&
      Math.hypot(evento.clientX - puntero.inicioX, evento.clientY - puntero.inicioY) >= TOLERANCIA_CLIC
    ) {
      apretadoDesde = -1;
    }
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
    if (evento.relatedTarget !== null) return;
    mouseEnVentana = false;
    if (explorandoImagen) {
      imagenProyecto.explorar(null);
      explorandoImagen = false;
    }
    grilla?.mostrar(false);
    pedirCuadro();
  };

  const alSoltar = (evento: PointerEvent): void => {
    if (!puntero || evento.pointerId !== puntero.id) return;
    const movido = Math.hypot(evento.clientX - puntero.inicioX, evento.clientY - puntero.inicioY);
    const esTactil = puntero.esTactil;
    puntero = null;
    pedirCuadro();
    const estallo = soltarCarga();
    // Un giro fuerte al soltar deja piezas corridas.
    if (movido >= TOLERANCIA_CLIC && !estaQuieto()) {
      const giro = Math.hypot(velocidadRotacion, velocidadInclinacion);
      memoria = Math.max(memoria, limitar(giro / controlesMemoria.velocidad, 0, 1));
    }
    if (esTactil) pedirGiroscopio();
    if (evento.type !== 'pointerup' || movido >= TOLERANCIA_CLIC || estallo) return;
    // Un clic (no un arrastre) sobre la imagen abre el proyecto; sobre el cubo armado, baja a S02.
    if (tocaImagen(evento)) {
      irAlProyecto();
    } else if (accionCubo && enS01() && tocaCubo(evento, cajaClic)) {
      accionCubo();
    }
  };

  const alCambiarVisibilidad = (): void => {
    if (document.hidden) {
      cancelAnimationFrame(cuadro);
      cuadro = 0;
      anterior = 0;
      imagenProyecto.reproducir(false);
    } else {
      pedirCuadro();
    }
  };

  const alPerderContexto = (evento: Event): void => {
    evento.preventDefault();
    cancelAnimationFrame(cuadro);
    cuadro = 0;
    imagenProyecto.reproducir(false);
    marcarSinWebgl(new Error('Se perdió el contexto WebGL'));
  };

  const observadorTamano = new ResizeObserver(encuadrar);
  observadorTamano.observe(canvas);
  observadorTamano.observe(lugar);
  // El largo de la página cambia las marcas del viaje.
  observadorTamano.observe(document.body);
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
      imagenProyecto.cargarVideo();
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
      window.removeEventListener('deviceorientation', alInclinar);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      canvas.removeEventListener('webglcontextlost', alPerderContexto);
      dejarDeEscucharMovimiento();
      imagenProyecto.soltar();
      nebulosa.soltar();
      universo.soltar();
      grilla?.soltar();
      chispas?.soltar();
      cuboMalla.soltar();
      escena.soltar();
    },
  };
}
