/**
 * Renderer, luces, piso y cámara. Un solo canvas fijo para todo el inicio.
 * No tiene loop propio: dibuja cuando se lo piden.
 */
import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  AmbientLight,
  Color,
  DirectionalLight,
  Fog,
  Mesh,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene,
  WebGLRenderer,
  type Object3D,
  type ToneMapping,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { cubo, escena as controlesEscena } from '../config/controles';

const { fondo, luz, sombra, camara, render, niebla } = controlesEscena;

const MAPEOS_TONO: Record<'ACESFilmic' | 'AgX' | 'Neutral', ToneMapping> = {
  ACESFilmic: ACESFilmicToneMapping,
  AgX: AgXToneMapping,
  Neutral: NeutralToneMapping,
};

/** Rectángulo del canvas, en píxeles CSS, donde tiene que quedar centrado el cubo. */
export interface Zona {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export class Escena {
  private readonly renderer: WebGLRenderer;
  private readonly escena = new Scene();
  private readonly camara = new PerspectiveCamera(camara.fov, 1, camara.near, camara.far);
  private readonly soltables: { dispose(): void }[] = [];

  /** Falla si el navegador no puede crear el contexto WebGL. */
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: render.antialias });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, render.pixelRatioMax));
    this.renderer.toneMapping = MAPEOS_TONO[render.toneMapping];
    this.renderer.toneMappingExposure = render.toneMappingExposure;
    this.renderer.shadowMap.enabled = true;
    // Desde r186 PCFShadowMap ya filtra suave: PCFSoftShadowMap se quitó.
    this.renderer.shadowMap.type = PCFShadowMap;

    this.escena.background = new Color(fondo.color);
    this.escena.fog = new Fog(fondo.color, niebla.near, niebla.far);

    // Reflejos suaves de un estudio. El generador se suelta apenas arma el mapa.
    const generador = new PMREMGenerator(this.renderer);
    const entorno = new RoomEnvironment();
    const mapaEntorno = generador.fromScene(entorno, luz.entorno.blur).texture;
    entorno.dispose();
    generador.dispose();
    this.escena.environment = mapaEntorno;
    this.escena.environmentIntensity = luz.entorno.environmentIntensity;
    this.soltables.push(mapaEntorno);

    this.escena.add(new AmbientLight(luz.ambiente.color, luz.ambiente.intensity));

    const principal = new DirectionalLight(luz.principal.color, luz.principal.intensity);
    principal.position.set(...luz.principal.position);
    principal.castShadow = true;
    principal.shadow.mapSize.set(sombra.mapSize, sombra.mapSize);
    Object.assign(principal.shadow.camera, {
      left: -sombra.alcance,
      right: sombra.alcance,
      top: sombra.alcance,
      bottom: -sombra.alcance,
    });
    this.escena.add(principal);

    // Luz acento que sale del centro. En S03 crece cuando el cubo se abre.
    const luzNucleo = new PointLight(
      cubo.nucleo.luz.color,
      cubo.nucleo.luz.intensity,
      cubo.nucleo.luz.distance,
      cubo.nucleo.luz.decay,
    );
    this.escena.add(luzNucleo);

    const geometriaPiso = new PlaneGeometry(80, 80);
    const materialPiso = new MeshStandardMaterial({
      color: fondo.piso.color,
      roughness: fondo.piso.roughness,
      metalness: fondo.piso.metalness,
      envMapIntensity: fondo.piso.envMapIntensity,
    });
    const piso = new Mesh(geometriaPiso, materialPiso);
    piso.rotation.x = -Math.PI / 2;
    piso.position.y = fondo.piso.y;
    piso.receiveShadow = true;
    this.escena.add(piso);
    this.soltables.push(geometriaPiso, materialPiso);
  }

  agregar(objeto: Object3D): void {
    this.escena.add(objeto);
  }

  /**
   * Ajusta el tamaño del canvas y centra el cubo en la zona.
   * setViewOffset corre el centro de la imagen sin deformar la perspectiva.
   */
  encuadrar(ancho: number, alto: number, zona: Zona): void {
    this.renderer.setSize(ancho, alto, false);

    const ladoZona = Math.max(1, Math.min(zona.ancho, zona.alto) * camara.ocupacion);
    const tangente = Math.tan((camara.fov * Math.PI) / 360);
    // Distancia a la que la extensión del cubo ocupa ladoZona píxeles de un alto total de `alto`.
    const distancia = Math.min(
      camara.distanciaMax,
      Math.max(camara.distanciaMin, (camara.extension * alto) / (ladoZona * 2 * tangente)),
    );
    this.camara.position.set(0, distancia * camara.elevacion, distancia);
    this.camara.lookAt(0, 0, 0);
    this.camara.aspect = ancho / alto;

    const centroX = zona.x + zona.ancho / 2;
    const centroY = zona.y + zona.alto / 2;
    this.camara.setViewOffset(ancho, alto, ancho / 2 - centroX, alto / 2 - centroY, ancho, alto);
    this.camara.updateProjectionMatrix();
  }

  dibujar(): void {
    this.renderer.render(this.escena, this.camara);
  }

  soltar(): void {
    for (const recurso of this.soltables) recurso.dispose();
    this.renderer.dispose();
  }
}
