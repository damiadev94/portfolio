/**
 * Renderer, luces, piso y cámara. Un solo canvas fijo para todo el inicio.
 * No tiene loop propio: dibuja cuando se lo piden.
 */
import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  AmbientLight,
  BackSide,
  Box3,
  BoxGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
  type Texture,
  type Quaternion,
  type ToneMapping,
} from 'three';
import { cubo, escena as controlesEscena } from '../config/controles';
import { Post } from './post';

const { fondo, luz, sombra, camara, render, niebla } = controlesEscena;
const { viaje } = cubo;
/**
 * El cubo mide `piezas.lado` por dentro y `viaje.lado` en la escena: todo lo que se mide en
 * unidades de escena (cámara, luces, sombra, niebla) se escala igual.
 */
export const ESCALA_CUBO = viaje.lado / cubo.piezas.lado;
const RADIANES = Math.PI / 180;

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

/**
 * Estudio para los reflejos: una sala oscura con paneles de luz.
 * Los paneles dan reflejos nítidos sobre el bisel, que es donde se lee el metal.
 */
function crearEstudio(): { escena: Scene; soltar(): void } {
  const { entorno } = luz;
  const estudio = new Scene();
  const recursos: { dispose(): void }[] = [];

  const geometriaSala = new BoxGeometry(24, 16, 24);
  const materialSala = new MeshBasicMaterial({ color: entorno.paredes, side: BackSide });
  estudio.add(new Mesh(geometriaSala, materialSala));
  recursos.push(geometriaSala, materialSala);

  // Ancho, alto, posición e intensidad de cada panel. Las medidas son del estudio, no de la escena.
  const paneles: [number, number, readonly [number, number, number], number][] = [
    [9, 6, [-7, 7, 5], entorno.principal],
    [14, 1.4, [0, 7.8, -1], entorno.techo],
    [1.6, 9, [8, 2, -7], entorno.contraluz],
    [4, 3, [8, 0, 7], entorno.relleno],
  ];
  for (const [ancho, alto, posicion, intensidad] of paneles) {
    const geometria = new PlaneGeometry(ancho, alto);
    // Más de 1 en el color: el estudio se arma en HDR y el panel brilla de verdad.
    const material = new MeshBasicMaterial({
      color: new Color(1, 1, 1).multiplyScalar(intensidad),
      side: DoubleSide,
    });
    const panel = new Mesh(geometria, material);
    panel.position.set(...posicion);
    panel.lookAt(0, 0, 0);
    estudio.add(panel);
    recursos.push(geometria, material);
  }

  return {
    escena: estudio,
    soltar: () => {
      for (const recurso of recursos) recurso.dispose();
    },
  };
}

export class Escena {
  private readonly renderer: WebGLRenderer;
  private readonly escena = new Scene();
  private readonly camara = new PerspectiveCamera(camara.fov, 1, camara.near, camara.far * ESCALA_CUBO);
  /** El cubo y lo que va adentro, escalados a `viaje.lado`. */
  private readonly mundo = new Group();
  private readonly principal: DirectionalLight;
  private readonly contraluz: DirectionalLight;
  private readonly ambiente: AmbientLight;
  private readonly niebla: Fog;
  private readonly inicio = new Vector3();
  private readonly proyectado = new Vector3();
  private readonly colorNucleo = new Color(cubo.nucleo.luz.color);
  private readonly colorNucleoAdentro = new Color(viaje.adentro.colorNucleo);
  private readonly soltables: { dispose(): void }[] = [];
  private readonly luzNucleo: PointLight;
  private readonly luzCursor: PointLight;
  private readonly adelante = new Vector3();
  private readonly post: Post;
  private readonly mapaEntorno: Texture;
  private readonly rayo = new Raycaster();
  private readonly puntero = new Vector2();
  private readonly inversa = new Matrix4();
  private readonly origen = new Vector3();
  private readonly tangente = Math.tan((camara.fov * Math.PI) / 360);

  private ancho = 1;
  private alto = 1;
  private zona: Zona = { x: 0, y: 0, ancho: 1, alto: 1 };
  private escalaPixel = 0;
  private distancia: number = camara.distanciaMin * ESCALA_CUBO;
  private centroX = 0;
  private centroY = 0;
  /** De 0 a 1: cámara adentro del cubo. */
  private adentro = 0;
  /** Fracción de la resolución: menos de 1 adentro. */
  private resolucion = 1;

  /** Falla si el navegador no puede crear el contexto WebGL. */
  constructor(
    canvas: HTMLCanvasElement,
    private readonly esComputadora: boolean,
  ) {
    this.renderer = new WebGLRenderer({ canvas, antialias: render.antialias });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, render.pixelRatioMax));
    this.renderer.toneMapping = MAPEOS_TONO[render.toneMapping];
    this.renderer.toneMappingExposure = render.toneMappingExposure;
    this.renderer.shadowMap.enabled = true;
    // Desde r186 PCFShadowMap ya filtra suave: PCFSoftShadowMap se quitó.
    this.renderer.shadowMap.type = PCFShadowMap;

    this.escena.background = new Color(fondo.color);
    this.niebla = new Fog(niebla.color, niebla.near * ESCALA_CUBO, niebla.far * ESCALA_CUBO);
    this.escena.fog = this.niebla;
    this.mundo.scale.setScalar(ESCALA_CUBO);
    this.escena.add(this.mundo);

    // Reflejos del estudio. El generador y la sala se sueltan apenas está el mapa.
    const generador = new PMREMGenerator(this.renderer);
    const estudio = crearEstudio();
    const mapaEntorno = generador.fromScene(estudio.escena, luz.entorno.blur).texture;
    estudio.soltar();
    generador.dispose();
    this.mapaEntorno = mapaEntorno;
    this.escena.environment = mapaEntorno;
    this.escena.environmentIntensity = luz.entorno.environmentIntensity;
    this.soltables.push(mapaEntorno);

    this.ambiente = new AmbientLight(luz.ambiente.color, luz.ambiente.intensity);
    this.escena.add(this.ambiente);

    const principal = new DirectionalLight(luz.principal.color, luz.principal.intensity);
    this.principal = principal;
    principal.position.set(...luz.principal.position).multiplyScalar(ESCALA_CUBO);
    principal.castShadow = true;
    const ladoSombra = esComputadora ? sombra.mapSize.computadora : sombra.mapSize.celular;
    principal.shadow.mapSize.set(ladoSombra, ladoSombra);
    Object.assign(principal.shadow.camera, {
      left: -sombra.alcance * ESCALA_CUBO,
      right: sombra.alcance * ESCALA_CUBO,
      top: sombra.alcance * ESCALA_CUBO,
      bottom: -sombra.alcance * ESCALA_CUBO,
      far: 500 * ESCALA_CUBO,
    });
    this.escena.add(principal);

    const contraluz = new DirectionalLight(luz.contraluz.color, luz.contraluz.intensity);
    this.contraluz = contraluz;
    contraluz.position.set(...luz.contraluz.position).multiplyScalar(ESCALA_CUBO);
    this.escena.add(contraluz);

    // Luz acento que sale del centro. En S03 pasa detrás de la pared.
    this.luzNucleo = new PointLight(
      cubo.nucleo.luz.color,
      cubo.nucleo.luz.intensity,
      cubo.nucleo.luz.distance * ESCALA_CUBO,
      cubo.nucleo.luz.decay,
    );
    this.escena.add(this.luzNucleo);

    // Luz que sigue al cursor, delante del cubo. Arranca apagada.
    this.luzCursor = new PointLight(luz.cursor.color, 0, luz.cursor.distance * ESCALA_CUBO, luz.cursor.decay);
    this.escena.add(this.luzCursor);

    const geometriaPiso = new PlaneGeometry(80 * ESCALA_CUBO, 80 * ESCALA_CUBO);
    const materialPiso = new MeshStandardMaterial({
      color: fondo.piso.color,
      roughness: fondo.piso.roughness,
      metalness: fondo.piso.metalness,
      envMapIntensity: fondo.piso.envMapIntensity,
    });
    const piso = new Mesh(geometriaPiso, materialPiso);
    piso.rotation.x = -Math.PI / 2;
    piso.position.y = fondo.piso.y * ESCALA_CUBO;
    piso.receiveShadow = true;
    // Sin profundidad y antes que todo: la grilla del fondo se ve también sobre el piso.
    // Nada lo atraviesa, así que el orden alcanza para que el cubo quede encima.
    materialPiso.depthWrite = false;
    piso.renderOrder = -1;
    this.escena.add(piso);
    this.soltables.push(geometriaPiso, materialPiso);

    this.post = new Post(this.renderer, this.escena, this.camara, esComputadora);
  }

  /** Mapa de reflejos del estudio, para materiales que lo usan con su propia intensidad. */
  get entorno(): Texture {
    return this.mapaEntorno;
  }

  agregar(objeto: Object3D): void {
    this.escena.add(objeto);
  }

  /** Agrega algo que se mide como el cubo (piezas.lado) y se escala con él. */
  agregarEnCubo(objeto: Object3D): void {
    this.mundo.add(objeto);
  }

  /** Ajusta el tamaño del canvas y la distancia para que el cubo entre en la zona. */
  encuadrar(ancho: number, alto: number, zona: Zona): void {
    this.ancho = ancho;
    this.alto = alto;
    this.aplicarResolucion();
    this.camara.aspect = ancho / alto;
    this.fijarZona(zona);
  }

  /**
   * Cambia el lugar del cubo sin tocar el tamaño del canvas: la distancia de la cámara del hero
   * y el centro de la imagen. En todo el viaje la imagen queda centrada en la zona del hero.
   */
  fijarZona(zona: Zona): void {
    const alto = this.alto;
    this.zona = zona;
    const ladoZona = Math.max(1, Math.min(zona.ancho, zona.alto) * camara.ocupacion);
    // Distancia a la que la extensión del cubo ocupa ladoZona píxeles de un alto total de `alto`.
    const distancia =
      ESCALA_CUBO *
      Math.min(
        camara.distanciaMax,
        Math.max(camara.distanciaMin, (camara.extension * alto) / (ladoZona * 2 * this.tangente)),
      );
    this.distancia = distancia;
    this.escalaPixel = (2 * distancia * this.tangente) / this.alto;
    this.inicio.set(0, distancia * camara.elevacion, distancia);

    this.centroX = this.zona.x + this.zona.ancho / 2;
    this.centroY = this.zona.y + this.zona.alto / 2;
    this.aplicarLente();
  }

  /**
   * setViewOffset corre el centro de la imagen sin deformar la perspectiva: afuera al centro de la
   * zona del cubo, adentro al punto de fuga de `viaje.adentro.centro`. Adentro el FOV se abre.
   */
  private aplicarLente(): void {
    const t = this.adentro;
    const [fugaX, fugaY] = this.esComputadora ? viaje.adentro.centro.computadora : viaje.adentro.centro.celular;
    const x = this.centroX + (fugaX * this.ancho - this.centroX) * t;
    const y = this.centroY + (fugaY * this.alto - this.centroY) * t;
    const fovAdentro = this.esComputadora ? viaje.adentro.fov.computadora : viaje.adentro.fov.celular;
    this.camara.fov = camara.fov + (fovAdentro - camara.fov) * t;
    this.camara.setViewOffset(this.ancho, this.alto, this.ancho / 2 - x, this.alto / 2 - y, this.ancho, this.alto);
    this.camara.updateProjectionMatrix();
  }

  private aplicarResolucion(): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, render.pixelRatioMax) * this.resolucion);
    this.renderer.setSize(this.ancho, this.alto, false);
    this.post.ajustar(this.ancho, this.alto, this.renderer.getPixelRatio());
  }

  /** Posición de la cámara en el hero: mira al centro del cubo, levemente desde arriba. */
  get posicionInicio(): Vector3 {
    return this.inicio;
  }

  /**
   * Ubica la cámara del viaje. `girarX` y `girarY` (grados) inclinan apenas la mirada, sin
   * girarla sobre su eje.
   */
  ubicarCamara(posicion: Vector3, mira: Vector3, girarX: number, girarY: number): void {
    this.camara.position.copy(posicion);
    this.camara.lookAt(mira);
    if (girarX !== 0 || girarY !== 0) {
      this.camara.rotateY(-girarX * RADIANES);
      this.camara.rotateX(-girarY * RADIANES);
    }
    this.camara.updateMatrixWorld();
  }

  /** Punto de la escena en la pantalla, en píxeles CSS. */
  aPantalla(punto: Vector3, destino: Vector2): Vector2 {
    this.proyectado.copy(punto).project(this.camara);
    return destino.set(((this.proyectado.x + 1) / 2) * this.ancho, ((1 - this.proyectado.y) / 2) * this.alto);
  }

  /** Posición de la cámara, en la escena. */
  get posicionCamara(): Vector3 {
    return this.camara.position;
  }

  /**
   * Luz de adentro, de 0 (afuera) a 1 (adentro del cubo): se apagan la luz principal y su sombra,
   * baja la contraluz y la niebla se cierra.
   */
  fijarAdentro(adentro: number): void {
    if (adentro !== this.adentro) {
      this.adentro = adentro;
      this.aplicarLente();
      // Adentro, menos resolución: se cambia una sola vez al cruzar la mitad, no en cada cuadro.
      const resolucion = adentro > 0.5 ? viaje.adentro.resolucion : 1;
      if (resolucion !== this.resolucion) {
        this.resolucion = resolucion;
        this.aplicarResolucion();
      }
    }
    const { adentro: luzAdentro } = viaje;
    const mezclar = (afuera: number, dentro: number): number => afuera + (dentro - afuera) * adentro;
    this.principal.intensity = luz.principal.intensity * mezclar(1, luzAdentro.principal);
    this.contraluz.intensity = luz.contraluz.intensity * mezclar(1, luzAdentro.contraluz);
    this.ambiente.intensity = luz.ambiente.intensity * mezclar(1, luzAdentro.ambiente);
    // Con la luz principal apagada la sombra no aporta: no se vuelve a calcular.
    this.renderer.shadowMap.autoUpdate = this.principal.intensity > 0.01;
    this.luzNucleo.color.copy(this.colorNucleo).lerp(this.colorNucleoAdentro, adentro);
    this.niebla.near = mezclar(niebla.near * ESCALA_CUBO, luzAdentro.nieblaNear);
    this.niebla.far = mezclar(niebla.far * ESCALA_CUBO, luzAdentro.nieblaFar);
  }

  /** Unidades de escena por píxel CSS, a la distancia del centro del cubo. */
  get unidadesPorPixel(): number {
    return this.escalaPixel;
  }

  /** Píxeles del dispositivo por píxel CSS, ya con el tope de controles. */
  get pixeles(): number {
    return this.renderer.getPixelRatio();
  }

  /** Píxeles del dispositivo que ocupa una unidad de escena a distancia 1. Para el tamaño de puntos. */
  get escalaPuntos(): number {
    return (this.alto * this.renderer.getPixelRatio()) / (2 * this.tangente);
  }

  /** Distancia de la cámara del hero al centro del cubo. */
  get distanciaCamara(): number {
    return this.distancia;
  }

  /** Centro del cubo en la pantalla, en píxeles CSS. */
  get centroCuboX(): number {
    return this.centroX;
  }

  get centroCuboY(): number {
    return this.centroY;
  }

  /** Intensidad y lugar de la luz del núcleo, en coordenadas de la escena (0 es el centro del cubo). */
  iluminarNucleo(intensidad: number, posicion: Vector3, alcance: number): void {
    this.luzNucleo.intensity = intensidad;
    this.luzNucleo.position.copy(posicion);
    this.luzNucleo.distance = alcance;
  }

  /**
   * Ubica la luz del cursor donde apunta el cursor, `luz.cursor.adelante` unidades delante del
   * centro del cubo. `intensidad` de 0 a 1.
   */
  iluminarCursor(x: number, y: number, ancho: number, alto: number, intensidad: number): void {
    this.luzCursor.intensity = luz.cursor.intensity * intensidad;
    if (intensidad <= 0) return;
    this.apuntar(x, y, ancho, alto);
    this.camara.getWorldDirection(this.adelante);
    const { direction, origin } = this.rayo.ray;
    const coseno = Math.max(1e-3, direction.dot(this.adelante));
    const largo = Math.max(0, this.distancia - luz.cursor.adelante * ESCALA_CUBO) / coseno;
    this.luzCursor.position.copy(origin).addScaledVector(direction, largo);
  }

  /** Orientación de la cámara, para objetos que la miran. */
  get orientacionCamara(): Quaternion {
    return this.camara.quaternion;
  }

  private apuntar(x: number, y: number, ancho: number, alto: number): void {
    this.puntero.set((x / ancho) * 2 - 1, -(y / alto) * 2 + 1);
    this.rayo.setFromCamera(this.puntero, this.camara);
  }

  /**
   * Dónde toca el punto de la pantalla una caja, en coordenadas propias del objeto.
   * `direccion` recibe hacia dónde va el rayo, en esas mismas coordenadas.
   * Devuelve false si no la toca.
   */
  tocaCaja(
    x: number,
    y: number,
    ancho: number,
    alto: number,
    objeto: Object3D,
    caja: Box3,
    destino: Vector3,
    direccion?: Vector3,
  ): boolean {
    this.apuntar(x, y, ancho, alto);
    this.inversa.copy(objeto.matrixWorld).invert();
    this.rayo.ray.applyMatrix4(this.inversa);
    direccion?.copy(this.rayo.ray.direction).normalize();
    return this.rayo.ray.intersectBox(caja, destino) !== null;
  }

  /**
   * Distancia entre el rayo del cursor y el centro del objeto, en coordenadas propias del objeto.
   * `destino` recibe el punto del rayo más cercano a ese centro.
   */
  distanciaRayo(
    x: number,
    y: number,
    ancho: number,
    alto: number,
    objeto: Object3D,
    destino: Vector3,
  ): number {
    this.apuntar(x, y, ancho, alto);
    this.inversa.copy(objeto.matrixWorld).invert();
    this.rayo.ray.applyMatrix4(this.inversa);
    this.rayo.ray.closestPointToPoint(this.origen, destino);
    return destino.length();
  }

  /** Humo detrás del texto (cubo.viaje.humo), de 0 a 1. `segundos` lo mueve: quieto, no cambia. */
  fijarHumo(intensidad: number, segundos: number): void {
    this.post.fijarHumo(intensidad, segundos, this.esComputadora, this.ancho / Math.max(1, this.alto));
  }

  /** `segundos` mueve el grano: con el mismo valor queda quieto. */
  dibujar(segundos: number): void {
    this.post.dibujar(segundos);
  }

  soltar(): void {
    for (const recurso of this.soltables) recurso.dispose();
    this.post.soltar();
    this.renderer.dispose();
  }
}
