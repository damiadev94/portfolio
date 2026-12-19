/**
 * Miniatura del proyecto en el centro del cubo abierto (S03).
 * Arranca con la imagen A01. El loop V01 se carga recién cuando se pide y reemplaza a A01
 * cuando ya tiene cuadros para mostrar.
 */
import {
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  VideoTexture,
  type Texture,
} from 'three';
import { cubo } from '../config/controles';

const { miniatura } = cubo.apertura;
const { sombra } = miniatura;
/** Ancho sobre alto de A01 y V01. */
const ANCHO_RELATIVO = 16 / 9;
/** Aire alrededor de la imagen para la sombra, en fracción del alto. */
const RELLENO = sombra.difuminado + sombra.bajada;
/** Plano completo, imagen más sombra, con el alto de la imagen como unidad. */
const PLANO = new Vector2(ANCHO_RELATIVO + RELLENO * 2, 1 + RELLENO * 2);
const MITAD_IMAGEN = new Vector2(ANCHO_RELATIVO / 2, 0.5);
const RADIO = Math.min(miniatura.radio, 0.5);
/** Segundos de diferencia debajo de los cuales no vale la pena saltar: menos de un cuadro. */
const SALTO_MINIMO = 1 / 30;

/** Distancia con signo a un rectángulo redondeado: negativa adentro. */
function distanciaRectangulo(x: number, y: number): number {
  const dx = Math.abs(x) - MITAD_IMAGEN.x + RADIO;
  const dy = Math.abs(y) - MITAD_IMAGEN.y + RADIO;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - RADIO;
}

const sombreadoVertices = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const sombreadoPixeles = /* glsl */ `
  uniform sampler2D map;
  uniform float uOpacidad;
  uniform vec2 uPlano;
  uniform vec2 uMitad;
  uniform float uRadio;
  uniform float uSombra;
  uniform float uDifuminado;
  uniform float uBajada;
  varying vec2 vUv;

  float rectangulo(vec2 p) {
    vec2 d = abs(p) - uMitad + uRadio;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - uRadio;
  }

  void main() {
    vec2 q = (vUv - 0.5) * uPlano;
    float d = rectangulo(q);
    float borde = fwidth(d);
    float imagen = 1.0 - smoothstep(-borde, borde, d);
    // Sombra: el mismo rectángulo, corrido hacia abajo y difuminado hacia afuera.
    float ds = rectangulo(q + vec2(0.0, uBajada));
    float sombra = uSombra * (1.0 - smoothstep(-uDifuminado * 0.3, uDifuminado, ds));
    vec4 color = texture2D(map, q / (uMitad * 2.0) + 0.5);
    float alfa = imagen + sombra * (1.0 - imagen);
    // La sombra es negra: solo la imagen aporta color.
    gl_FragColor = vec4(color.rgb * imagen / max(alfa, 1e-4), alfa * uOpacidad);
    #include <colorspace_fragment>
  }
`;

export class Miniatura {
  readonly malla: Mesh;

  private readonly geometria: PlaneGeometry;
  private readonly material: ShaderMaterial;
  private readonly imagen: Texture;
  private video: HTMLVideoElement | null = null;
  private texturaVideo: VideoTexture | null = null;
  private quiereReproducir = false;
  /** Con el cursor encima: el video sigue al cursor en lugar de correr solo. Null sin explorar. */
  private explorando: number | null = null;

  constructor(urlImagen: string, private readonly urlVideo: string, private readonly alCargar: () => void) {
    this.imagen = new TextureLoader().load(urlImagen, alCargar, undefined, (error: unknown) => {
      console.error('No se pudo cargar la miniatura A01', error);
    });
    this.imagen.colorSpace = SRGBColorSpace;

    this.geometria = new PlaneGeometry(PLANO.x, PLANO.y);
    // Siempre adelante de las piezas, sin niebla ni mapeo de tono: es lo que hay que ver.
    // Esquinas redondeadas y sombra difusa en el mismo plano.
    this.material = new ShaderMaterial({
      uniforms: {
        map: { value: this.imagen },
        uOpacidad: { value: 0 },
        uPlano: { value: PLANO },
        uMitad: { value: MITAD_IMAGEN },
        uRadio: { value: RADIO },
        uSombra: { value: sombra.opacidad },
        uDifuminado: { value: sombra.difuminado },
        uBajada: { value: sombra.bajada },
      },
      vertexShader: sombreadoVertices,
      fragmentShader: sombreadoPixeles,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.malla = new Mesh(this.geometria, this.material);
    this.malla.renderOrder = 10;
  }

  private get opacidad(): number {
    return (this.material.uniforms['uOpacidad']?.value as number | undefined) ?? 0;
  }

  /** Si un punto del plano, en sus coordenadas de textura, cae sobre la imagen y no sobre la sombra. */
  contiene(u: number, v: number): boolean {
    return distanciaRectangulo((u - 0.5) * PLANO.x, (v - 0.5) * PLANO.y) <= 0;
  }

  /**
   * @param progreso de 0 a 1: el pasaje de S02 a S03, ya suavizado.
   * @param alto alto de la imagen terminada, en unidades de escena.
   */
  actualizar(progreso: number, alto: number): void {
    const lineal = Math.max(0, (progreso - miniatura.apareceDesde) / (1 - miniatura.apareceDesde));
    // Aparece y termina de aparecer de a poco (smoothstep), sin corte al empezar.
    const visible = lineal * lineal * (3 - 2 * lineal);
    // Siempre se dibuja, aunque sea transparente: así el material se compila al cargar
    // y no en medio del scroll.
    const opacidad = this.material.uniforms['uOpacidad'];
    if (opacidad) opacidad.value = visible;
    const escala = (miniatura.escalaInicial + (1 - miniatura.escalaInicial) * progreso) * alto;
    this.malla.scale.setScalar(escala);
  }

  /** Alto de la imagen como se ve ahora, en unidades de escena. */
  get altoActual(): number {
    return this.malla.scale.y;
  }

  /** Radio de las esquinas, en fracción del alto. */
  get radio(): number {
    return RADIO;
  }

  /**
   * Con el cursor sobre la miniatura, su posición horizontal elige el momento de V01.
   * `u` es la coordenada de textura del plano (con la sombra); null deja de explorar y el video
   * vuelve a correr solo.
   */
  explorar(u: number | null): void {
    if (u === null) {
      if (this.explorando === null) return;
      this.explorando = null;
      this.reproducir(this.quiereReproducir);
      return;
    }
    const enImagen = ((u - 0.5) * PLANO.x) / ANCHO_RELATIVO + 0.5;
    this.explorando = Math.min(1, Math.max(0, enImagen));
    const video = this.video;
    if (!video) return;
    if (!video.paused) video.pause();
    this.buscar(video);
  }

  /** Lleva el video al momento que pide el cursor, sin pedir otro salto hasta terminar el anterior. */
  private buscar(video: HTMLVideoElement): void {
    if (this.explorando === null || video.seeking || !Number.isFinite(video.duration)) return;
    const destino = this.explorando * video.duration;
    if (Math.abs(video.currentTime - destino) > SALTO_MINIMO) video.currentTime = destino;
  }

  /** Opaca lo suficiente como para hacerle clic. */
  get activa(): boolean {
    return this.opacidad > 0.5;
  }

  /** Crea el video recién al acercarse a S03. Llamarlo de nuevo no hace nada. */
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
        // Mismo tipo de textura que A01: no recompila el material.
        const mapa = this.material.uniforms['map'];
        if (mapa) mapa.value = this.texturaVideo;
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
    this.material.dispose();
    this.geometria.dispose();
  }
}
