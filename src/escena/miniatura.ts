/**
 * Miniatura del proyecto en el centro del cubo abierto (S03).
 * Arranca con la imagen A01. El loop V01 se carga recién cuando se pide y reemplaza a A01
 * cuando ya tiene cuadros para mostrar.
 */
import {
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
  VideoTexture,
  type Texture,
} from 'three';
import { cubo } from '../config/controles';

const { miniatura } = cubo.apertura;
const PROPORCION = 9 / 16;

export class Miniatura {
  readonly malla: Mesh;

  private readonly geometria: PlaneGeometry;
  private readonly material: MeshBasicMaterial;
  private readonly imagen: Texture;
  private video: HTMLVideoElement | null = null;
  private texturaVideo: VideoTexture | null = null;
  private quiereReproducir = false;

  constructor(urlImagen: string, private readonly urlVideo: string, private readonly alCargar: () => void) {
    this.imagen = new TextureLoader().load(urlImagen, alCargar, undefined, (error: unknown) => {
      console.error('No se pudo cargar la miniatura A01', error);
    });
    this.imagen.colorSpace = SRGBColorSpace;

    this.geometria = new PlaneGeometry(miniatura.ancho, miniatura.ancho * PROPORCION);
    // Siempre adelante de las piezas, sin niebla: es lo que hay que ver.
    this.material = new MeshBasicMaterial({
      map: this.imagen,
      transparent: true,
      opacity: 0,
      fog: false,
      depthTest: false,
      depthWrite: false,
    });
    this.malla = new Mesh(this.geometria, this.material);
    this.malla.renderOrder = 10;
  }

  /**
   * @param progreso de 0 a 1: el pasaje de S02 a S03, ya suavizado.
   * @param escalaBase 1 en computadora, `escalaCelular` en el celular.
   */
  actualizar(progreso: number, escalaBase: number): void {
    const lineal = Math.max(0, (progreso - miniatura.apareceDesde) / (1 - miniatura.apareceDesde));
    // Aparece y termina de aparecer de a poco (smoothstep), sin corte al empezar.
    const visible = lineal * lineal * (3 - 2 * lineal);
    // Siempre se dibuja, aunque sea transparente: así el material se compila al cargar
    // y no en medio del scroll.
    this.material.opacity = visible;
    const escala = (miniatura.escalaInicial + (1 - miniatura.escalaInicial) * progreso) * escalaBase;
    this.malla.scale.setScalar(escala);
  }

  /** Opaca lo suficiente como para hacerle clic. */
  get activa(): boolean {
    return this.material.opacity > 0.5;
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
        this.material.map = this.texturaVideo;
        this.alCargar();
      },
      { once: true },
    );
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
    if (!video) return;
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
