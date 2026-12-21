/**
 * Pared de S03, adentro del cubo: un grupo de piezas forma delante de la cámara una pared con la
 * imagen del proyecto. Referencia: prototipos/apertura-pared/index.html.
 *
 * - asignarPared: qué piezas van a la pared (las más cercanas a un punto detrás de ella) y a qué celda.
 * - fasesPared: las tres fases (aplanar, girar, cerrar) según el avance de S03, y la vuelta antes de S04.
 * - prepararShader: la imagen en la cara frontal de las piezas de la pared, la luz propia de S02 (aGlow)
 *   y el gris de las piezas de adentro (onBeforeCompile).
 * - ImagenProyecto: A01 de entrada; V01 cuando empieza a reproducirse.
 */
import {
  Color,
  Matrix3,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector4,
  VideoTexture,
  type MeshStandardMaterial,
  type Texture,
} from 'three';
import { cubo, escena } from '../config/controles';

const { pared, material, nucleo, viaje } = cubo;
/** Ancho sobre alto de A01 y V01. */
const PROPORCION_IMAGEN = 16 / 9;
/** Segundos de diferencia debajo de los cuales no vale la pena saltar en el video: menos de un cuadro. */
const SALTO_MINIMO = 1 / 30;
/** Cuánto se mezcla la posición x de cada pieza con azar al ordenarlas en columnas, en celdas. */
const DESORDEN_COLUMNAS = 0.6;
/** Marca de las piezas que no van a la pared. */
export const FUERA_DE_PARED = 0xffff;

/** Arranca y llega con velocidad cero. */
const suave = (valor: number): number => {
  const t = Math.min(1, Math.max(0, valor));
  return t * t * (3 - 2 * t);
};
const limitar = (valor: number): number => Math.min(1, Math.max(0, valor));
const tramo = (valor: number, [desde, hasta]: readonly [number, number]): number =>
  limitar((valor - desde) / Math.max(1e-6, hasta - desde));

export interface LugaresPared {
  columnas: number;
  filas: number;
  /** Columna de cada pieza; FUERA_DE_PARED si no va a la pared. */
  columna: Uint16Array;
  fila: Uint16Array;
  /** De 0 (centro de la pared) a 1 (borde): retardo del aplanado. */
  retardoAplanar: Float32Array;
  /** De 0 a 1: retardo del giro que muestra la imagen, del centro hacia afuera. */
  retardoGiro: Float32Array;
}

/**
 * Elige columnas × filas piezas y las reparte como el prototipo: ordenadas por x (con algo de azar)
 * en columnas y cada columna por y en filas. Las toma del anillo de afuera del cubo (lejos del eje
 * del pasillo, z), que desde adentro no se ve: las paredes del pasillo quedan enteras. Entre ellas,
 * las más cercanas a `origen`.
 * @param posiciones de cada pieza, en coordenadas de la cámara (x a la derecha, y arriba), de a tres.
 * @param separacion entre piezas, en las mismas unidades: el ancho de cada anillo.
 */
export function asignarPared(
  posiciones: Float32Array,
  origen: readonly [number, number, number],
  columnas: number,
  filas: number,
  celda: number,
  separacion: number,
): LugaresPared {
  const cantidad = posiciones.length / 3;
  const enPared = columnas * filas;
  if (enPared > cantidad) {
    throw new Error(`La pared de ${columnas} × ${filas} necesita más piezas que las ${cantidad} del cubo: revisá cubo.pared`);
  }
  const x = (n: number): number => posiciones[n * 3] ?? 0;
  const y = (n: number): number => posiciones[n * 3 + 1] ?? 0;
  const z = (n: number): number => posiciones[n * 3 + 2] ?? 0;
  const distancia = (n: number): number => Math.hypot(x(n) - origen[0], y(n) - origen[1], z(n) - origen[2]);

  // Anillo de cada pieza alrededor del eje del pasillo: 0 el de afuera.
  const lejos = (n: number): number => Math.max(Math.abs(x(n)), Math.abs(y(n)));
  let maximo = 0;
  for (let n = 0; n < cantidad; n++) maximo = Math.max(maximo, lejos(n));
  const anillo = (n: number): number => Math.round((maximo - lejos(n)) / separacion);
  const elegidas = Array.from({ length: cantidad }, (_, n) => n)
    .sort((a, b) => anillo(a) - anillo(b) || distancia(a) - distancia(b))
    .slice(0, enPared);
  const desorden = new Map<number, number>();
  for (const n of elegidas) desorden.set(n, x(n) + (Math.random() - 0.5) * celda * DESORDEN_COLUMNAS);
  elegidas.sort((a, b) => (desorden.get(a) ?? 0) - (desorden.get(b) ?? 0));

  const columna = new Uint16Array(cantidad).fill(FUERA_DE_PARED);
  const fila = new Uint16Array(cantidad);
  for (let c = 0; c < columnas; c++) {
    const enColumna = elegidas.slice(c * filas, (c + 1) * filas).sort((a, b) => y(a) - y(b));
    enColumna.forEach((pieza, f) => {
      columna[pieza] = c;
      fila[pieza] = f;
    });
  }

  const medioX = (columnas - 1) / 2;
  const medioY = (filas - 1) / 2;
  const retardoAplanar = new Float32Array(cantidad);
  const retardoGiro = new Float32Array(cantidad);
  for (const n of elegidas) {
    const dx = ((columna[n] ?? 0) - medioX) / medioX;
    const dy = ((fila[n] ?? 0) - medioY) / medioY;
    retardoAplanar[n] = Math.min(1, Math.hypot(dx, dy) / pared.aplanar.alcance);
    retardoGiro[n] = Math.min(1, Math.hypot(dx * pared.girar.ancho, dy * pared.girar.alto) / pared.girar.alcance);
  }
  return { columnas, filas, columna, fila, retardoAplanar, retardoGiro };
}

export interface FasesPared {
  /** 0 a 1: las piezas viajan a la pared (antes de los retardos de cada pieza). */
  aplanado: number;
  /** 0 a 1, lineal: el giro que muestra la imagen. */
  giro: number;
  /** 0 a 1: las piezas se juntan y la imagen queda limpia. */
  cierre: number;
  /** 0 a 1: cuánto es pared el conjunto. Para el video y el clic. */
  forma: number;
  /** 0 a 1: las piezas vuelven a su lugar antes de S04. */
  deja: number;
}

/**
 * @param progreso avance de S03 fija, de 0 a 1.
 * @param deja de 0 a 1: la pared se desarma y cada pieza vuelve a su lugar.
 */
export function fasesPared(progreso: number, deja: number, destino: FasesPared): FasesPared {
  const aplanado = suave(tramo(progreso, pared.fases.aplanar));
  destino.aplanado = aplanado;
  destino.giro = tramo(progreso, pared.fases.girar);
  destino.cierre = suave(tramo(progreso, pared.fases.cerrar)) * (1 - deja);
  destino.forma = aplanado * (1 - deja);
  destino.deja = deja;
  return destino;
}

/** Recorte de la textura para que la pared, de otra proporción, no deforme la imagen 16:9. */
export function recorteImagen(columnas: number, filas: number, destino: Vector4): Vector4 {
  const proporcion = columnas / filas;
  if (proporcion > PROPORCION_IMAGEN) {
    // Pared más ancha: se recorta arriba y abajo.
    const alto = PROPORCION_IMAGEN / proporcion;
    return destino.set(0, (1 - alto) / 2, 1, alto);
  }
  const ancho = proporcion / PROPORCION_IMAGEN;
  return destino.set((1 - ancho) / 2, 0, ancho, 1);
}

// Matrices del mapeo de tono ACES de three (ACESFilmicToneMapping), por columnas.
// Se invierten para que la imagen salga del posproceso como entró.
const ENTRADA_ACES = new Matrix3().fromArray([
  0.59719, 0.076, 0.0284, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777,
]);
const SALIDA_ACES = new Matrix3().fromArray([
  1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602,
]);

export interface UniformesPared {
  [nombre: string]: { value: unknown };
  uGlow: { value: Color };
  uNeutro: { value: number };
  uMetal: { value: Color };
  uFilo: { value: Color };
  uFiloFuerza: { value: number };
  uFiloAncho: { value: number };
  uRugosidadMinima: { value: number };
  uTopeBrillo: { value: number };
  uImagen: { value: Texture };
  uMezcla: { value: number };
  uCierre: { value: number };
  uLado: { value: number };
  uCelda: { value: Vector2 };
  uRecorte: { value: Vector4 };
  uBrillo: { value: number };
  uFiel: { value: number };
  uTecho: { value: number };
  uExposicion: { value: number };
  uEntradaInversa: { value: Matrix3 };
  uSalidaInversa: { value: Matrix3 };
}

export function crearUniformesPared(imagen: { value: Texture }, lado: number, lugares: LugaresPared): UniformesPared {
  return {
    // Luz propia de S02: el acento, con la intensidad de controles. Por debajo del umbral del bloom.
    uGlow: { value: new Color(nucleo.color).multiplyScalar(viaje.luces.intensidad) },
    uNeutro: { value: 0 },
    uMetal: { value: new Color(material.color) },
    uFilo: { value: new Color(material.filo.color) },
    uFiloFuerza: { value: material.filo.fuerza },
    uFiloAncho: { value: material.filo.ancho },
    uRugosidadMinima: { value: material.rugosidadMinima },
    uTopeBrillo: { value: material.tope },
    uImagen: imagen,
    uMezcla: { value: 0 },
    uCierre: { value: 0 },
    uLado: { value: lado },
    uCelda: { value: new Vector2(1 / lugares.columnas, 1 / lugares.filas) },
    uRecorte: { value: recorteImagen(lugares.columnas, lugares.filas, new Vector4()) },
    uBrillo: { value: pared.imagen.brillo },
    uFiel: { value: escena.render.toneMapping === 'ACESFilmic' ? pared.imagen.fiel : 0 },
    uTecho: { value: pared.imagen.techo },
    uExposicion: { value: escena.render.toneMappingExposure },
    uEntradaInversa: { value: ENTRADA_ACES.clone().invert() },
    uSalidaInversa: { value: SALIDA_ACES.clone().invert() },
  };
}

/**
 * Suma la imagen a la cara frontal de las piezas de la pared. Es el shader del prototipo, con dos
 * cambios: la mezcla va después de la niebla (si no, la niebla agrisa la imagen) y la imagen se pasa
 * por la inversa del mapeo de tono ACES, porque acá el mapeo lo hace el posproceso (OutputPass).
 * Atributo por instancia aImg: columna / columnas, fila / filas, 1 si es de la pared (0 a 1).
 * Atributo aGlow: luz propia en acento (S02). uNeutro lleva el color de cada pieza al metal (adentro).
 */
export function prepararShader(material: MeshStandardMaterial, uniformes: UniformesPared): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader =
      /* glsl */ `
      attribute vec3 aImg;
      attribute float aGlow;
      attribute vec2 aAcabado;
      varying float vGlow;
      varying vec2 vAcabado;
      varying float vBisel;
      uniform float uLado;
      uniform float uFiloAncho;
      uniform float uCierre;
      varying vec3 vImg;
      varying vec2 vLoc;
      varying float vCara;
    ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vImg = aImg;
        vGlow = aGlow;
        vAcabado = aAcabado;
        // Bisel: donde la normal no apunta derecho a un eje.
        vec3 normalAbs = abs(normal);
        vBisel = 1.0 - smoothstep(uFiloAncho, 1.0, max(max(normalAbs.x, normalAbs.y), normalAbs.z));
        vLoc = position.xy / uLado + 0.5;
        // Al cerrarse, la imagen también cubre el bisel: no quedan rendijas.
        vCara = smoothstep(mix(0.55, -0.3, uCierre), mix(0.95, 0.35, uCierre), normal.z) * aImg.z;
        `,
      );
    shader.fragmentShader =
      /* glsl */ `
      uniform sampler2D uImagen;
      uniform vec3 uGlow;
      uniform float uNeutro;
      uniform vec3 uMetal;
      uniform vec3 uFilo;
      uniform float uFiloFuerza;
      uniform float uRugosidadMinima;
      uniform float uTopeBrillo;
      varying float vGlow;
      varying vec2 vAcabado;
      varying float vBisel;
      uniform float uMezcla;
      uniform vec2 uCelda;
      uniform vec4 uRecorte;
      uniform float uBrillo;
      uniform float uFiel;
      uniform float uTecho;
      uniform float uExposicion;
      uniform mat3 uEntradaInversa;
      uniform mat3 uSalidaInversa;
      varying vec3 vImg;
      varying vec2 vLoc;
      varying float vCara;

      // Inversa de RRTAndODTFit de three, canal por canal: y = (v² + a v − b) / (c v² + d v + e).
      vec3 inversaAjuste(vec3 y) {
        vec3 A = 1.0 - 0.983729 * y;
        vec3 B = 0.0245786 - 0.4329510 * y;
        vec3 C = -(0.000090537 + 0.238081 * y);
        return (-B + sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A);
      }

      vec3 inversaAces(vec3 color) {
        vec3 y = clamp(uSalidaInversa * clamp(color, 0.0, uTecho), 0.0, uTecho);
        return max(uEntradaInversa * inversaAjuste(y), 0.0) * 0.6 / uExposicion;
      }
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          /* glsl */ `#include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, uMetal, uNeutro);
          // Las piezas de la pared quedan limpias: sin sombra ni filo sobre la imagen.
          float limpia = vImg.z * uMezcla;
          diffuseColor.rgb *= mix(vAcabado.x, 1.0, limpia);
          diffuseColor.rgb = mix(diffuseColor.rgb, uFilo, vBisel * uFiloFuerza * (1.0 - limpia));
          `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          /* glsl */ `#include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor * vAcabado.y, uRugosidadMinima, 1.0);
          `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          /* glsl */ `#include <emissivemap_fragment>
          totalEmissiveRadiance += uGlow * vGlow;
          `,
        )
        .replace(
        '#include <fog_fragment>',
        /* glsl */ `#include <fog_fragment>
        // El reflejo del metal a veces da valores enormes o inválidos en un canal: el bloom los
        // vuelve puntos de colores. Se descartan y se pone un techo.
        vec3 sinDestellos = gl_FragColor.rgb;
        if (any(isnan(sinDestellos)) || any(isinf(sinDestellos))) sinDestellos = vec3(0.0);
        gl_FragColor.rgb = min(sinDestellos, vec3(uTopeBrillo));
        float conImagen = vCara * uMezcla;
        if (conImagen > 0.0) {
          vec2 uvImagen = uRecorte.xy + (vImg.xy + clamp(vLoc, 0.0, 1.0) * uCelda) * uRecorte.zw;
          vec3 imagen = texture2D(uImagen, uvImagen).rgb;
          imagen = mix(imagen, inversaAces(imagen), uFiel);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, imagen + gl_FragColor.rgb * uBrillo, conImagen);
        }
        `,
      );
  };
  material.customProgramCacheKey = () => 'pared-imagen';
}

/**
 * La imagen del proyecto para la pared: A01 de entrada; V01 cuando empieza a reproducirse.
 * El video se crea recién al acercarse a S03 (cargarVideo).
 */
export class ImagenProyecto {
  /** Uniforme compartido con el material: al cambiar de textura no se recompila. */
  readonly uniforme: { value: Texture };

  private readonly imagen: Texture;
  private video: HTMLVideoElement | null = null;
  private texturaVideo: VideoTexture | null = null;
  private quiereReproducir = false;
  /** Con el cursor encima: el video sigue al cursor en lugar de correr solo. Null sin explorar. */
  private explorando: number | null = null;

  constructor(
    urlImagen: string,
    private readonly urlVideo: string,
    private readonly alCargar: () => void,
  ) {
    this.imagen = new TextureLoader().load(urlImagen, alCargar, undefined, (error: unknown) => {
      console.error('No se pudo cargar la miniatura A01', error);
    });
    this.imagen.colorSpace = SRGBColorSpace;
    this.uniforme = { value: this.imagen };
  }

  /** Crea el video. Llamarlo de nuevo no hace nada. */
  cargarVideo(): void {
    if (this.video) return;
    const video = document.createElement('video');
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.setAttribute('muted', '');
    video.src = this.urlVideo;
    video.addEventListener(
      'playing',
      () => {
        if (!this.texturaVideo) return;
        this.uniforme.value = this.texturaVideo;
        this.alCargar();
      },
      { once: true },
    );
    // Cada salto termina en un cuadro nuevo: se pide dibujarlo y, si el cursor se movió, otro salto.
    video.addEventListener('seeked', () => {
      this.alCargar();
      this.buscar(video);
    });
    video.addEventListener('error', () => {
      console.error('No se pudo cargar el loop V01: queda la imagen A01', video.error);
    });
    this.texturaVideo = new VideoTexture(video);
    this.texturaVideo.colorSpace = SRGBColorSpace;
    this.video = video;
    if (this.quiereReproducir) this.reproducir(true);
  }

  /** Reproduce o pausa V01. Si todavía no se cargó, lo recuerda para cuando cargue. */
  reproducir(reproducir: boolean): void {
    this.quiereReproducir = reproducir;
    const video = this.video;
    if (!video || this.explorando !== null) return;
    if (reproducir && video.paused) {
      video.play().catch((error: unknown) => {
        // El navegador puede negar la reproducción (ahorro de batería): queda el último cuadro.
        console.warn('El navegador no dejó reproducir V01', error);
      });
    } else if (!reproducir && !video.paused) {
      video.pause();
    }
  }

  /**
   * Con el cursor sobre la imagen, su posición horizontal (0 a 1 sobre el video) elige el momento
   * de V01. null deja de explorar y el video vuelve a correr solo.
   */
  explorar(posicion: number | null): void {
    if (posicion === null) {
      if (this.explorando === null) return;
      this.explorando = null;
      this.reproducir(this.quiereReproducir);
      return;
    }
    this.explorando = limitar(posicion);
    const video = this.video;
    if (!video) return;
    if (!video.paused) video.pause();
    this.buscar(video);
  }

  get estaExplorando(): boolean {
    return this.explorando !== null;
  }

  /** Lleva el video al momento que pide el cursor, sin pedir otro salto hasta terminar el anterior. */
  private buscar(video: HTMLVideoElement): void {
    if (this.explorando === null || video.seeking || !Number.isFinite(video.duration)) return;
    const destino = this.explorando * video.duration;
    if (Math.abs(video.currentTime - destino) > SALTO_MINIMO) video.currentTime = destino;
  }

  /** Hay video corriendo: la escena tiene que seguir dibujando para mostrar sus cuadros. */
  get reproduciendo(): boolean {
    return this.video !== null && !this.video.paused;
  }

  soltar(): void {
    this.video?.pause();
    this.video?.removeAttribute('src');
    this.video?.load();
    this.texturaVideo?.dispose();
    this.imagen.dispose();
  }
}
