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
  /** Lo que va encima de los efectos: nítido, sin grano, viñeta ni mapeo de tono. */
  private readonly encima = new Scene();
  private readonly camara = new PerspectiveCamera(camara.fov, 1, camara.near, camara.far);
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
  private distanciaBase: number = camara.distanciaMin;
  private centrado = 0;
  private escalaPixel = 0;
  private distancia: number = camara.distanciaMin;
  private centroX = 0;
  private centroY = 0;
  private elevacion: number = camara.elevacion;
  private factorDistancia = 1;

  /** Falla si el navegador no puede crear el contexto WebGL. */
  constructor(canvas: HTMLCanvasElement, esComputadora: boolean) {
    this.renderer = new WebGLRenderer({ canvas, antialias: render.antialias });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, render.pixelRatioMax));
    this.renderer.toneMapping = MAPEOS_TONO[render.toneMapping];
    this.renderer.toneMappingExposure = render.toneMappingExposure;
    this.renderer.shadowMap.enabled = true;
    // Desde r186 PCFShadowMap ya filtra suave: PCFSoftShadowMap se quitó.
    this.renderer.shadowMap.type = PCFShadowMap;

    this.escena.background = new Color(fondo.color);
    this.escena.fog = new Fog(niebla.color, niebla.near, niebla.far);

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

    this.escena.add(new AmbientLight(luz.ambiente.color, luz.ambiente.intensity));

    const principal = new DirectionalLight(luz.principal.color, luz.principal.intensity);
    principal.position.set(...luz.principal.position);
    principal.castShadow = true;
    const ladoSombra = esComputadora ? sombra.mapSize.computadora : sombra.mapSize.celular;
    principal.shadow.mapSize.set(ladoSombra, ladoSombra);
    Object.assign(principal.shadow.camera, {
      left: -sombra.alcance,
      right: sombra.alcance,
      top: sombra.alcance,
      bottom: -sombra.alcance,
    });
    this.escena.add(principal);

    const contraluz = new DirectionalLight(luz.contraluz.color, luz.contraluz.intensity);
    contraluz.position.set(...luz.contraluz.position);
    this.escena.add(contraluz);

    // Luz acento que sale del centro. Crece cuando el cubo se abre.
    this.luzNucleo = new PointLight(
      cubo.nucleo.luz.color,
      cubo.nucleo.luz.intensity,
      cubo.nucleo.luz.distance,
      cubo.nucleo.luz.decay,
    );
    this.escena.add(this.luzNucleo);

    // Luz que sigue al cursor, delante del cubo. Arranca apagada.
    this.luzCursor = new PointLight(luz.cursor.color, 0, luz.cursor.distance, luz.cursor.decay);
    this.escena.add(this.luzCursor);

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

  /** Se dibuja después de los efectos y encima de todo. */
  agregarEncima(objeto: Object3D): void {
    this.encima.add(objeto);
  }

  /** Ajusta el tamaño del canvas y la distancia para que el cubo entre en la zona. */
  encuadrar(ancho: number, alto: number, zona: Zona): void {
    this.renderer.setSize(ancho, alto, false);
    this.post.ajustar(ancho, alto, this.renderer.getPixelRatio());
    this.ancho = ancho;
    this.alto = alto;
    this.camara.aspect = ancho / alto;
    this.fijarZona(zona);
  }

  /**
   * Cambia el lugar del cubo sin tocar el tamaño del canvas. Se puede llamar en cada cuadro:
   * así el cubo pasa de un lugar a otro entre escenas.
   */
  fijarZona(zona: Zona): void {
    const alto = this.alto;
    this.zona = zona;
    const ladoZona = Math.max(1, Math.min(zona.ancho, zona.alto) * camara.ocupacion);
    // Distancia a la que la extensión del cubo ocupa ladoZona píxeles de un alto total de `alto`.
    this.distanciaBase = Math.min(
      camara.distanciaMax,
      Math.max(camara.distanciaMin, (camara.extension * alto) / (ladoZona * 2 * this.tangente)),
    );
    this.aplicarCamara();
  }

  /**
   * 0 deja el cubo en su zona; 1 lo lleva al centro de la pantalla (S02).
   * setViewOffset corre el centro de la imagen sin deformar la perspectiva.
   */
  centrar(valor: number): void {
    if (valor === this.centrado) return;
    this.centrado = valor;
    this.aplicarCamara();
  }

  /**
   * Plano de la escena: altura de la cámara (fracción de la distancia, como `camara.elevacion`)
   * y distancia (veces la normal). S04 y S05 tienen el suyo.
   */
  fijarPlano(elevacion: number, distancia: number): void {
    if (elevacion === this.elevacion && distancia === this.factorDistancia) return;
    this.elevacion = elevacion;
    this.factorDistancia = distancia;
    this.aplicarCamara();
  }

  private aplicarCamara(): void {
    const t = this.centrado;
    const distancia =
      this.distanciaBase * (1 + (cubo.enfoque.distanciaCamara - 1) * t) * this.factorDistancia;
    this.distancia = distancia;
    this.escalaPixel = (2 * distancia * this.tangente) / this.alto;
    // Negativa, mira desde abajo.
    const altura = distancia * this.elevacion;
    this.camara.position.set(0, altura, distancia);
    this.camara.lookAt(0, 0, 0);

    const zonaX = this.zona.x + this.zona.ancho / 2;
    const zonaY = this.zona.y + this.zona.alto / 2;
    this.centroX = zonaX + (this.ancho / 2 - zonaX) * t;
    this.centroY = zonaY + (this.alto / 2 - zonaY) * t;
    this.camara.setViewOffset(
      this.ancho,
      this.alto,
      this.ancho / 2 - this.centroX,
      this.alto / 2 - this.centroY,
      this.ancho,
      this.alto,
    );
    this.camara.updateProjectionMatrix();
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

  /** Distancia de la cámara al centro del cubo. */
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

  /** 0 armado, 1 abierto. `extra` suma la reacción al cursor, en fracción. */
  iluminarNucleo(apertura: number, extra = 0): void {
    const { intensity, intensityAbierto } = cubo.nucleo.luz;
    this.luzNucleo.intensity = (intensity + (intensityAbierto - intensity) * apertura) * (1 + extra);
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
    const largo = Math.max(0, this.distancia - luz.cursor.adelante) / coseno;
    this.luzCursor.position.copy(origin).addScaledVector(direction, largo);
  }

  /** Deja el objeto de frente a la cámara. */
  mirarCamara(objeto: Object3D): void {
    objeto.quaternion.copy(this.camara.quaternion);
  }

  /** Orientación de la cámara, para objetos que la miran. */
  get orientacionCamara(): Quaternion {
    return this.camara.quaternion;
  }

  private apuntar(x: number, y: number, ancho: number, alto: number): void {
    this.puntero.set((x / ancho) * 2 - 1, -(y / alto) * 2 + 1);
    this.rayo.setFromCamera(this.puntero, this.camara);
  }

  /** Si el punto de la pantalla, en píxeles CSS del canvas, cae sobre el objeto. */
  toca(
    x: number,
    y: number,
    ancho: number,
    alto: number,
    objeto: Object3D,
    filtro?: (u: number, v: number) => boolean,
  ): boolean {
    this.apuntar(x, y, ancho, alto);
    const impacto = this.rayo.intersectObject(objeto, false)[0];
    if (!impacto) return false;
    return !filtro || !impacto.uv || filtro(impacto.uv.x, impacto.uv.y);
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

  /** `segundos` mueve el grano: con el mismo valor queda quieto. */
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

  dibujar(segundos: number): void {
    this.post.dibujar(segundos);
    this.renderer.autoClear = false;
    this.renderer.render(this.encima, this.camara);
    this.renderer.autoClear = true;
  }

  soltar(): void {
    for (const recurso of this.soltables) recurso.dispose();
    this.post.soltar();
    this.renderer.dispose();
  }
}
