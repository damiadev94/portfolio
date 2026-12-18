/**
 * Renderer, luces, piso y cámara. Un solo canvas fijo para todo el inicio.
 * No tiene loop propio: dibuja cuando se lo piden.
 */
import {
  ACESFilmicToneMapping,
  AmbientLight,
  Color,
  DirectionalLight,
  Fog,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Scene,
  WebGLRenderer,
  type Object3D,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { configCubo } from './cubo.config';

const { colores, luz, escena: valoresEscena, camara: valoresCamara } = configCubo;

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
  private readonly camara = new PerspectiveCamera(valoresCamara.campoVisual, 1, 0.1, 100);
  private readonly soltables: { dispose(): void }[] = [];

  /** Falla si el navegador no puede crear el contexto WebGL. */
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, valoresEscena.maximoPixeles));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.shadowMap.enabled = true;
    // Desde r186 PCFShadowMap ya filtra suave: PCFSoftShadowMap se quitó.
    this.renderer.shadowMap.type = PCFShadowMap;

    this.escena.background = new Color(colores.fondo);
    this.escena.fog = new Fog(colores.fondo, valoresEscena.nieblaCerca, valoresEscena.nieblaLejos);

    // Reflejos suaves de un estudio. El generador se suelta apenas arma el mapa.
    const generador = new PMREMGenerator(this.renderer);
    const entorno = new RoomEnvironment();
    const mapaEntorno = generador.fromScene(entorno, luz.entorno.desenfoque).texture;
    entorno.dispose();
    generador.dispose();
    this.escena.environment = mapaEntorno;
    this.escena.environmentIntensity = luz.entorno.intensidad;
    this.soltables.push(mapaEntorno);

    this.escena.add(new AmbientLight(luz.ambiente.color, luz.ambiente.intensidad));

    const principal = new DirectionalLight(luz.principal.color, luz.principal.intensidad);
    principal.position.set(...luz.principal.posicion);
    principal.castShadow = true;
    principal.shadow.mapSize.set(luz.principal.tamanoSombra, luz.principal.tamanoSombra);
    const alcance = luz.principal.alcanceSombra;
    Object.assign(principal.shadow.camera, {
      left: -alcance,
      right: alcance,
      top: alcance,
      bottom: -alcance,
    });
    this.escena.add(principal);

    // Luz acento que sale del centro. En S03 crece cuando el cubo se abre.
    const luzNucleo = new PointLight(
      colores.acento,
      luz.nucleo.intensidad,
      luz.nucleo.distancia,
      luz.nucleo.caida,
    );
    this.escena.add(luzNucleo);

    const geometriaPiso = new PlaneGeometry(80, 80);
    const materialPiso = new MeshStandardMaterial({
      color: colores.piso,
      roughness: 0.8,
      metalness: 0,
      envMapIntensity: 0,
    });
    const piso = new Mesh(geometriaPiso, materialPiso);
    piso.rotation.x = -Math.PI / 2;
    piso.position.y = valoresEscena.alturaPiso;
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

    const ladoZona = Math.max(1, Math.min(zona.ancho, zona.alto) * valoresCamara.ocupacion);
    const tangente = Math.tan((valoresCamara.campoVisual * Math.PI) / 360);
    // Distancia a la que la extensión del cubo ocupa ladoZona píxeles de un alto total de `alto`.
    const distancia = Math.min(
      valoresCamara.distanciaMaxima,
      Math.max(
        valoresCamara.distanciaMinima,
        (valoresCamara.extension * alto) / (ladoZona * 2 * tangente),
      ),
    );
    this.camara.position.set(0, distancia * valoresCamara.elevacion, distancia);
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
