/**
 * El cubo: una sola malla instanciada con todas las piezas.
 * Por cuadro solo se recalculan matrices: no se crean objetos.
 * Referencia visual: prototipos/cubo.html.
 */
import {
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoColorSpace,
  Quaternion,
  RepeatWrapping,
  Vector3,
  type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cubo as controlesCubo } from '../config/controles';
import {
  asignarPared,
  crearUniformesPared,
  fasesPared,
  prepararShader,
  FUERA_DE_PARED,
  type FasesPared,
  type LugaresPared,
  type UniformesPared,
} from './pared';

const {
  piezas,
  material,
  nucleo,
  respiracion,
  entrada,
  cursor,
  vibracion,
  memoria,
  estela,
  orbita,
  pared,
  viaje,
  ventana,
} = controlesCubo;
/** De unidades de escena a unidades del cubo (piezas.lado). */
const A_LOCAL = piezas.lado / viaje.lado;
/** Fracción de la separación: dos ejes a esa distancia cuentan como la misma cara (arista o esquina). */
const TOLERANCIA_CARA = 0.01;
/** Relieve: el segundo seno, más rápido y más chico, rompe el ritmo del primero. */
const RELIEVE_SEGUNDO_RITMO = 1.73;
const RELIEVE_SEGUNDO_PESO = 0.35;
const RADIO_PASILLO = viaje.pasillo.radio * A_LOCAL;
const ALCANCE_PASILLO = Math.max(RADIO_PASILLO + 1e-3, viaje.pasillo.alcance * A_LOCAL);
const CERCA_MAX = viaje.cerca.max * A_LOCAL;
const CERCA_MIN = Math.min(CERCA_MAX - 1e-3, viaje.cerca.min * A_LOCAL);
const PESO_RETARDO = viaje.pasillo.retardoCentro + viaje.pasillo.retardoFondo;
const ARCO_CAPA = viaje.capas.arco * A_LOCAL;
/** Profundidad de la cámara de S04 al llegar ('proceso'), en unidades de escena: las capas van delante. */
const Z_PROCESO = viaje.puntos.find((punto) => punto.nombre === 'proceso')?.posicion[2] ?? 0;
/** De unidades del cubo a unidades de escena. */
const A_ESCENA = viaje.lado / piezas.lado;
/** Las luces de S02 cambian poco: debajo de esta diferencia no se sube el atributo de nuevo. */
const CAMBIO_LUZ = 0.002;
const VUELTA = Math.PI * 2;
const RADIANES = Math.PI / 180;
/** Lado de la textura de cepillado, en píxeles. Se repite en cada cara. */
const LADO_CEPILLADO = 256;
const LINEAS_CEPILLADO = 420;
/** Debajo de este radio la pieza está sobre el eje del cursor y no tiene dirección propia. */
const RADIO_MINIMO = 1e-4;
const EJE_X = new Vector3(1, 0, 0);
const EJE_Y = new Vector3(0, 1, 0);
const CUARTO_DE_VUELTA = Math.PI / 2;
const GIRO_CURSOR = cursor.giro * RADIANES;
const GIRO_VIBRACION = vibracion.giro * RADIANES;
const VELOCIDAD_VIBRACION = vibracion.frecuencia * VUELTA;
const GIRO_MEMORIA = memoria.giro * RADIANES;
const ABAJO = new Vector3(0, -1, 0);
/** Hasta dónde llega el cráter desde donde el rayo toca la caja del cursor, más grande que el cubo. */
const PROFUNDIDAD_CRATER = cursor.profundidad + cursor.margen;
/** Un cuadro largo (pestaña de vuelta) no abre ni cierra de golpe. */
const PASO_MAXIMO_S = 0.1;

/** Arranca y llega con velocidad cero: la apertura no tiene tirones. */
function suavizar(valor: number): number {
  return valor * valor * valor * (valor * (valor * 6 - 15) + 10);
}

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(maximo, Math.max(minimo, valor));
}

/**
 * Rugosidad de metal cepillado: líneas horizontales finas, generadas en el navegador.
 * Blanco es la rugosidad del material; cada línea la baja un poco.
 */
function crearCepillado(): CanvasTexture {
  const lienzo = document.createElement('canvas');
  lienzo.width = LADO_CEPILLADO;
  lienzo.height = LADO_CEPILLADO;
  const contexto = lienzo.getContext('2d');
  if (!contexto) throw new Error('No se pudo crear el lienzo del cepillado');
  contexto.fillStyle = '#fff';
  contexto.fillRect(0, 0, LADO_CEPILLADO, LADO_CEPILLADO);
  for (let linea = 0; linea < LINEAS_CEPILLADO; linea++) {
    const gris = Math.round(255 * (1 - Math.random() * material.cepillado));
    contexto.fillStyle = `rgb(${gris},${gris},${gris})`;
    const largo = LADO_CEPILLADO * (0.3 + Math.random() * 0.7);
    contexto.fillRect(Math.random() * LADO_CEPILLADO, Math.random() * LADO_CEPILLADO, largo, 1);
  }
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = NoColorSpace;
  textura.wrapS = RepeatWrapping;
  textura.wrapT = RepeatWrapping;
  return textura;
}

/**
 * Dónde está la pared de S03 en la escena, de frente a la cámara del núcleo.
 * La arma inicio.ts con los valores de cubo.pared.
 */
export interface UbicacionPared {
  /** Centro de la pared. */
  centro: Vector3;
  /** Una celda hacia la derecha de la pantalla. */
  derecha: Vector3;
  /** Una celda hacia arriba de la pantalla. */
  arriba: Vector3;
  /** Hacia atrás, lejos de la cámara. Normalizado. */
  atras: Vector3;
  /** Orientación de la cámara: las caras de adelante la miran. */
  orientacion: Quaternion;
  /** Lado de una celda, en unidades de escena. */
  celda: number;
  /** De dónde salen las piezas: las más cercanas a este punto, en la escena con el cubo de frente. */
  origen: [number, number, number];
}

export interface EstadoCubo {
  /** Tiempo de la respiración. Quieto, deja de avanzar. */
  segundos: number;
  /** De 0 a 1: las piezas crecen desde el centro. 1 es el cubo armado. */
  entrada: number;
  /** De 0 a 1: avance de S03 fija. Las fases de la pared salen de acá. */
  pared: number;
  /** De 0 a 1: la pared se desarma antes de S04. */
  paredDeja: number;
  /** De 0 a 1, una por idea de S02: cuánto está encendida su franja. */
  luces: readonly number[];
  /** De 0 a 1, una por paso de S04: cuánto está abierta su capa. */
  capas: readonly number[];
  /** De 0 a 1: adentro, las piezas pierden el acento y quedan metal. */
  neutro: number;
  /** Movimiento reducido: la pared se funde pieza por pieza, sin arco ni giros. */
  fundido: boolean;
  ubicacionPared: UbicacionPared;
  /** Punto donde el rayo del cursor entra al cubo, en coordenadas del cubo. */
  cursor: Vector3;
  /** Hacia dónde va ese rayo, en coordenadas del cubo. Normalizado. */
  direccionCursor: Vector3;
  /** De 0 a 1: 0 sin cursor encima. */
  fuerzaCursor: number;
  /** De 0 a 1: qué tan cerca está el cursor del cubo. 1 encima. Hace temblar las piezas. */
  cercania: number;
  /** Punto del rayo del cursor más cercano al centro, en coordenadas del cubo. */
  puntoCercano: Vector3;
  /** Fracción que se suma a la distancia de cada pieza al centro: negativa se contrae, positiva estalla. */
  pulso: number;
  /** De 0 a 1: piezas corridas después de un arrastre fuerte. Baja sola. */
  memoria: number;
  /** De −1 a 1: velocidad del scroll. Positiva bajando: las piezas se atrasan hacia abajo. */
  estela: number;
  /** Radianes girados alrededor del cursor. Crece con el cursor cerca y vuelve a 0 al irse. */
  orbita: number;
  /** De 0 a 1: cuánto giran alrededor del cursor. */
  fuerzaOrbita: number;
  /** De 0 a 1: pasillo abierto a lo largo del eje de la cámara. */
  pasillo: number;
  /** Posición de la cámara, en la escena. Las piezas cerca de ella se achican. */
  camara: Vector3;
}

export class Cubo {
  /** Lo que gira: el controlador de la escena cambia su rotación. */
  readonly grupo = new Group();

  private readonly malla: InstancedMesh;
  private readonly geometria: RoundedBoxGeometry;
  private readonly material: MeshStandardMaterial;
  private readonly cepillado: CanvasTexture;
  private readonly cantidad: number;
  /** Posiciones de reposo, de a tres valores por pieza. */
  private readonly posiciones: Float32Array;
  private readonly distancias: Float32Array;
  private readonly esBorde: Uint8Array;
  private readonly azar: Float32Array;
  /** Otro número al azar por pieza: cuáles de cada franja se encienden en S02. */
  private readonly azarLuz: Float32Array;
  /** Hacia dónde se corre cada pieza después de un arrastre fuerte. Cero en las que no se corren. */
  private readonly desvio: Float32Array;
  /** Eje propio de cada pieza para girar alrededor del cursor (sin el del rayo) y su ritmo con signo. */
  private readonly ejeOrbita: Float32Array;
  private readonly ritmoOrbita: Float32Array;
  private readonly ejePieza = new Vector3();
  /** Ventana: de 0 a 1 cuánto está abierta cada pieza. Sube a su turno y baja sola. */
  private readonly abierto: Float32Array;
  /** Ventana: hacia dónde se desliza cada pieza, fijado al empezar a abrirse. */
  private readonly salidaVentana: Float32Array;
  /** Ventana: frente que avanza con el cursor quieto encima. Cada pieza abre cuando le llega. */
  private frente = 0;
  private hayAbiertas = false;
  private segundosPrevios = -1;
  /** Dónde estaba el cursor en el cuadro anterior, en la escena: el giro del cubo no cuenta como moverlo. */
  private readonly cursorPrevio = new Vector3();
  private readonly cursorMundo = new Vector3();
  private readonly empujeVentana = new Vector3();
  /** Centro de la ventana sobre la cara, dentro de sus bordes. */
  private readonly centroVentana = new Vector3();
  private readonly lateralGirado = new Vector3();
  private readonly giroOrbita = new Quaternion();
  private readonly distanciaMaxima: number;
  private readonly columnasPared: number;
  private readonly filasPared: number;
  /** Lugares de la pared y franjas de S02 para cada cara que puede quedar de frente (cuartos de vuelta). */
  private readonly caras: ({ lugares: LugaresPared; franja: Int8Array; capa: Int8Array } | null)[] = [
    null,
    null,
    null,
    null,
  ];
  private cara = -1;
  private lugares: LugaresPared;
  private franja: Int8Array;
  /** Capa de S04 (paso) de cada pieza; −1 si no es parte de una puerta. */
  private capa: Int8Array;
  /** aImg: columna / columnas, fila / filas y si muestra la imagen (solo las de la pared). */
  private readonly atributoImagen: InstancedBufferAttribute;
  /** aAcabado: sombra entre piezas (0–1) y factor de rugosidad de cada pieza. Fijo. */
  private readonly atributoAcabado: InstancedBufferAttribute;
  /** aGlow: luz propia de S02. */
  private readonly atributoLuz: InstancedBufferAttribute;
  /** Valores de luces y capas del último atributo subido. */
  private readonly lucesAplicadas: number[] = [];
  private readonly uniformes: UniformesPared;
  private readonly tamanoPieza: number;
  private readonly fases: FasesPared = { aplanado: 0, giro: 0, cierre: 0, forma: 0, deja: 0 };

  private readonly matriz = new Matrix4();
  private readonly inversa = new Matrix4();
  private readonly rotacionNula = new Quaternion();
  private readonly rotacion = new Quaternion();
  private readonly giro = new Euler();
  private readonly posicion = new Vector3();
  private readonly relativo = new Vector3();
  private readonly lateral = new Vector3();
  private readonly escala = new Vector3();
  private readonly abajoLocal = new Vector3();
  private readonly orientacion = new Quaternion();
  private readonly inversaGiro = new Quaternion();
  private readonly paredCentro = new Vector3();
  private readonly paredDerecha = new Vector3();
  private readonly paredArriba = new Vector3();
  private readonly paredAtras = new Vector3();
  private readonly paredOrientacion = new Quaternion();
  private readonly enPared = new Vector3();
  private readonly giroPared = new Quaternion();
  private readonly giroViaje = new Quaternion();
  private readonly camaraLocal = new Vector3();
  private readonly ejeAncho = new Vector3();
  private readonly ejeAlto = new Vector3();
  private readonly ejeFondo = new Vector3();
  private readonly giroMundo = new Quaternion();
  private readonly mitad: number;
  private readonly separacion: number;
  /** Relieve: eje (0 x, 1 y, 2 z) y sentido de la cara por la que cada pieza entra y sale. */
  private readonly ejeRelieve: Uint8Array;
  private readonly sentidoRelieve: Int8Array;
  /** Relieve: velocidad (rad/s), fase y amplitud (unidades) de cada pieza. */
  private readonly velocidadRelieve: Float32Array;
  private readonly faseRelieve: Float32Array;
  private readonly amplitudRelieve: Float32Array;

  /**
   * @param columnas y @param filas de la pared de S03 (columnas × filas piezas).
   * @param imagen uniforme de la imagen del proyecto (ImagenProyecto.uniforme).
   */
  constructor(
    porLado: number,
    segmentosBisel: number,
    conMaterialFisico: boolean,
    columnas: number,
    filas: number,
    imagen: { value: Texture },
  ) {
    this.cantidad = porLado ** 3;
    const separacion = piezas.lado / (porLado - 1);
    const tamano = separacion * piezas.tamano;
    this.tamanoPieza = tamano;
    const mitad = piezas.lado / 2;
    this.mitad = mitad;
    this.separacion = separacion;

    this.geometria = new RoundedBoxGeometry(
      tamano,
      tamano,
      tamano,
      segmentosBisel,
      tamano * piezas.bisel,
    );
    this.cepillado = crearCepillado();
    // El color de cada pieza va por instancia: el material queda en blanco.
    const base = {
      color: 0xffffff,
      metalness: material.metalness,
      roughness: material.roughness,
      roughnessMap: this.cepillado,
      envMapIntensity: material.envMapIntensity,
    };
    // En computadora, barniz, tornasolado y reflejo estirado: más caros, más definidos.
    this.material = conMaterialFisico
      ? new MeshPhysicalMaterial({
          ...base,
          clearcoat: material.clearcoat,
          clearcoatRoughness: material.clearcoatRoughness,
          ior: material.ior,
          iridescence: material.iridescence,
          anisotropy: material.anisotropy,
        })
      : new MeshStandardMaterial(base);
    this.malla = new InstancedMesh(this.geometria, this.material, this.cantidad);
    // Sin recorte por cámara: la pared queda lejos de donde three calcula la caja del cubo.
    this.malla.frustumCulled = false;
    this.malla.castShadow = true;
    this.malla.instanceMatrix.setUsage(DynamicDrawUsage);
    this.grupo.add(this.malla);

    this.posiciones = new Float32Array(this.cantidad * 3);
    this.distancias = new Float32Array(this.cantidad);
    this.esBorde = new Uint8Array(this.cantidad);
    this.azar = new Float32Array(this.cantidad);
    this.azarLuz = new Float32Array(this.cantidad);
    this.desvio = new Float32Array(this.cantidad * 3);
    this.ejeOrbita = new Float32Array(this.cantidad * 3);
    this.ritmoOrbita = new Float32Array(this.cantidad);
    this.abierto = new Float32Array(this.cantidad);
    this.salidaVentana = new Float32Array(this.cantidad * 3);
    this.ejeRelieve = new Uint8Array(this.cantidad);
    this.sentidoRelieve = new Int8Array(this.cantidad);
    this.velocidadRelieve = new Float32Array(this.cantidad);
    this.faseRelieve = new Float32Array(this.cantidad);
    this.amplitudRelieve = new Float32Array(this.cantidad);
    const [periodoCorto, periodoLargo] = respiracion.relieve.periodo;
    for (let n = 0; n < this.cantidad; n++) {
      const periodoPieza = periodoCorto + (periodoLargo - periodoCorto) * Math.random();
      this.velocidadRelieve[n] = VUELTA / periodoPieza;
      this.faseRelieve[n] = Math.random() * VUELTA;
      this.amplitudRelieve[n] =
        tamano * respiracion.relieve.amplitud * (1 - respiracion.relieve.desorden * Math.random());
      this.ejeOrbita.set([Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1], n * 3);
      const sentido = Math.random() < orbita.contrarias ? -1 : 1;
      this.ritmoOrbita[n] = sentido * (1 - orbita.variacion + 2 * orbita.variacion * Math.random());
    }

    const acabado = new Float32Array(this.cantidad * 2);
    const metal = new Color(material.color);
    const acento = new Color(nucleo.color);
    const color = new Color();
    const ultimo = porLado - 1;
    let indice = 0;
    let distanciaMaxima = 0;

    for (let i = 0; i < porLado; i++) {
      for (let j = 0; j < porLado; j++) {
        for (let k = 0; k < porLado; k++) {
          const x = i * separacion - mitad;
          const y = j * separacion - mitad;
          const z = k * separacion - mitad;
          const distancia = Math.hypot(x, y, z);
          const borde = i === 0 || j === 0 || k === 0 || i === ultimo || j === ultimo || k === ultimo;

          this.posiciones.set([x, y, z], indice * 3);
          this.distancias[indice] = distancia;
          this.esBorde[indice] = borde ? 1 : 0;
          // Relieve: sale por la cara más cercana. En aristas y esquinas, una de sus caras al azar.
          const lejos = [Math.abs(x), Math.abs(y), Math.abs(z)];
          const maximo = Math.max(...lejos);
          const caras = [0, 1, 2].filter((eje) => maximo - (lejos[eje] ?? 0) < separacion * TOLERANCIA_CARA);
          const eje = caras[Math.floor(Math.random() * caras.length)] ?? 0;
          this.ejeRelieve[indice] = eje;
          this.sentidoRelieve[indice] = (eje === 0 ? x : eje === 1 ? y : z) < 0 ? -1 : 1;
          this.azar[indice] = Math.random();
          this.azarLuz[indice] = Math.random();
          // Solo las de afuera, que se ven: hacia afuera y un poco al azar.
          if (borde && Math.random() < memoria.piezas) {
            this.lateral
              .set(x, y, z)
              .normalize()
              .add(this.posicion.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5))
              .normalize()
              .multiplyScalar(memoria.distancia * (0.5 + Math.random() * 0.5));
            this.desvio.set([this.lateral.x, this.lateral.y, this.lateral.z], indice * 3);
          }
          distanciaMaxima = Math.max(distanciaMaxima, distancia);

          // Afuera metal; adentro se mezcla con el acento según la cercanía al centro.
          const cercania = 1 - distancia / nucleo.radio;
          const mezcla = borde ? 0 : Math.min(1, nucleo.mezclaBase + cercania);
          color.copy(metal).lerp(acento, mezcla);
          // Cada pieza un poco más clara u oscura: el cubo no se ve impreso.
          color.offsetHSL(0, 0, (Math.random() - 0.5) * material.variacionTono);
          this.malla.setColorAt(indice, color);
          // Capas debajo de la superficie: 0 en la cara, más hacia el centro.
          const capa = Math.min(i, j, k, ultimo - i, ultimo - j, ultimo - k);
          acabado[indice * 2] = Math.max(material.sombra.minima, 1 - capa * material.sombra.porCapa);
          acabado[indice * 2 + 1] = 1 + (Math.random() * 2 - 1) * material.variacionRugosidad;
          indice++;
        }
      }
    }
    this.distanciaMaxima = distanciaMaxima;
    this.atributoAcabado = new InstancedBufferAttribute(acabado, 2);
    this.geometria.setAttribute('aAcabado', this.atributoAcabado);

    // Pared de S03 y luces de S02: dependen de qué cara queda de frente (se arman al entrar).
    this.columnasPared = columnas;
    this.filasPared = filas;
    this.lugares = {
      columnas,
      filas,
      columna: new Uint16Array(this.cantidad).fill(FUERA_DE_PARED),
      fila: new Uint16Array(this.cantidad),
      retardoAplanar: new Float32Array(this.cantidad),
      retardoGiro: new Float32Array(this.cantidad),
    };
    this.franja = new Int8Array(this.cantidad).fill(-1);
    this.capa = new Int8Array(this.cantidad).fill(-1);
    this.atributoImagen = new InstancedBufferAttribute(new Float32Array(this.cantidad * 3), 3);
    this.atributoImagen.setUsage(DynamicDrawUsage);
    this.geometria.setAttribute('aImg', this.atributoImagen);
    this.atributoLuz = new InstancedBufferAttribute(new Float32Array(this.cantidad), 1);
    this.atributoLuz.setUsage(DynamicDrawUsage);
    this.geometria.setAttribute('aGlow', this.atributoLuz);
    this.uniformes = crearUniformesPared(imagen, tamano, this.lugares);
    prepararShader(this.material, this.uniformes);
  }

  /** Fases de la pared del último cuadro. */
  get fasesPared(): Readonly<FasesPared> {
    return this.fases;
  }

  /**
   * Arma la pared y las franjas de S02 para la cara que queda de frente (giro de `cara` cuartos de
   * vuelta sobre y). Se calcula una vez por cara.
   */
  private usarCara(cara: number, origen: readonly [number, number, number], celda: number): void {
    if (cara === this.cara) return;
    this.cara = cara;
    let elegida = this.caras[cara];
    if (!elegida) {
      // Posición de reposo de cada pieza en la escena, con el cubo girado `cara` cuartos de vuelta.
      const angulo = cara * CUARTO_DE_VUELTA;
      const coseno = Math.cos(angulo);
      const seno = Math.sin(angulo);
      const enEscena = new Float32Array(this.cantidad * 3);
      const franja = new Int8Array(this.cantidad).fill(-1);
      const { franjas, interior, proporcion, desdeX } = viaje.luces;
      for (let n = 0; n < this.cantidad; n++) {
        const x = (this.posiciones[n * 3] ?? 0) * A_ESCENA;
        const y = (this.posiciones[n * 3 + 1] ?? 0) * A_ESCENA;
        const z = (this.posiciones[n * 3 + 2] ?? 0) * A_ESCENA;
        const xEscena = coseno * x + seno * z;
        const zEscena = -seno * x + coseno * z;
        enEscena.set([xEscena, y, zEscena], n * 3);
        // S02: las que quedan contra la pared del pasillo, en la franja de profundidad de cada idea.
        const afuera = Math.max(Math.abs(xEscena), Math.abs(y)) > interior;
        if (afuera || xEscena < desdeX || (this.azarLuz[n] ?? 1) > proporcion) continue;
        franjas.forEach(([cerca, lejos], orden) => {
          if (zEscena <= cerca && zEscena >= lejos) franja[n] = orden;
        });
      }
      elegida = {
        lugares: asignarPared(enEscena, origen, this.columnasPared, this.filasPared, celda, this.separacion * A_ESCENA),
        franja,
        capa: this.armarCapas(enEscena),
      };
      this.caras[cara] = elegida;
    }
    this.lugares = elegida.lugares;
    this.franja = elegida.franja;
    this.capa = elegida.capa;
    const datos = this.atributoImagen.array as Float32Array;
    for (let n = 0; n < this.cantidad; n++) {
      const columna = this.lugares.columna[n] ?? FUERA_DE_PARED;
      const enPared = columna !== FUERA_DE_PARED;
      datos[n * 3] = enPared ? columna / this.columnasPared : 0;
      datos[n * 3 + 1] = enPared ? (this.lugares.fila[n] ?? 0) / this.filasPared : 0;
      datos[n * 3 + 2] = enPared ? 1 : 0;
    }
    this.atributoImagen.needsUpdate = true;
    this.lucesAplicadas.length = 0;
  }

  /**
   * Puertas de S04: las capas de piezas delante de la cámara de 'proceso', de la más cercana a la
   * más lejana, una por paso. Solo las piezas cerca del eje (las que tapan el pasillo).
   * Si hay menos capas que pasos, las primeras se parten en dos hojas (izquierda y derecha), una por paso.
   * @param enEscena posición de reposo de cada pieza en la escena, con la cara de frente.
   */
  private armarCapas(enEscena: Float32Array): Int8Array {
    const capa = new Int8Array(this.cantidad).fill(-1);
    const { cantidad, radio, delante } = viaje.capas;
    const paso = this.separacion * A_ESCENA;
    // Número de capa de piezas a lo largo de z: 0 es la de atrás.
    const capaDe = (z: number): number => Math.round((z + this.mitad * A_ESCENA) / paso);
    // Profundidades de las capas de piezas delante de la cámara, de la más cercana a la más lejana.
    const profundidades = new Set<number>();
    for (let n = 0; n < this.cantidad; n++) {
      const z = enEscena[n * 3 + 2] ?? 0;
      if (z < Z_PROCESO - delante) profundidades.add(capaDe(z));
    }
    const capasDelante = [...profundidades].sort((a, b) => b - a);
    // Puertas: [capa de piezas, lado] (0 las dos hojas, −1 solo la izquierda, 1 solo la derecha).
    const partidas = Math.max(0, cantidad - capasDelante.length);
    const puertas: [number, number][] = [];
    for (const [orden, profundidad] of capasDelante.entries()) {
      if (puertas.length >= cantidad) break;
      if (orden < partidas) puertas.push([profundidad, -1], [profundidad, 1]);
      else puertas.push([profundidad, 0]);
    }
    for (let n = 0; n < this.cantidad; n++) {
      const x = enEscena[n * 3] ?? 0;
      const y = enEscena[n * 3 + 1] ?? 0;
      if (Math.max(Math.abs(x), Math.abs(y)) > radio) continue;
      const profundidad = capaDe(enEscena[n * 3 + 2] ?? 0);
      const lado = x < 0 ? -1 : 1;
      const orden = puertas.findIndex(([capaPuerta, ladoPuerta]) => capaPuerta === profundidad && (ladoPuerta === 0 || ladoPuerta === lado));
      if (orden >= 0) capa[n] = orden;
    }
    return capa;
  }

  /**
   * Luz propia: cada pieza de una franja de S02 toma el valor de su idea; cada pieza de una capa de
   * S04, el de su paso (abierta, queda encendida).
   */
  private actualizarLuces(luces: readonly number[], capas: readonly number[]): void {
    const valores = [...luces, ...capas];
    const cambio = valores.some((valor, orden) => Math.abs(valor - (this.lucesAplicadas[orden] ?? -1)) > CAMBIO_LUZ);
    if (!cambio) return;
    valores.forEach((valor, orden) => {
      this.lucesAplicadas[orden] = valor;
    });
    const datos = this.atributoLuz.array as Float32Array;
    for (let n = 0; n < this.cantidad; n++) {
      const franja = this.franja[n] ?? -1;
      const capa = this.capa[n] ?? -1;
      // Cada pieza un poco distinta: no se encienden como un bloque.
      const variacion = 0.55 + 0.45 * (this.azarLuz[n] ?? 0);
      const deFranja = franja < 0 ? 0 : suavizar(luces[franja] ?? 0) * variacion;
      const deCapa = capa < 0 ? 0 : suavizar(capas[capa] ?? 0) * viaje.capas.luz * variacion;
      datos[n] = Math.max(deFranja, deCapa);
    }
    this.atributoLuz.needsUpdate = true;
  }

  /** Pasa la ubicación de la pared a coordenadas del cubo, que está girado y escalado. */
  private ubicarPared(ubicacion: UbicacionPared): void {
    this.grupo.updateWorldMatrix(true, false);
    this.inversa.copy(this.grupo.matrixWorld).invert();
    this.grupo.getWorldQuaternion(this.inversaGiro).invert();
    this.paredCentro.copy(ubicacion.centro).applyMatrix4(this.inversa);
    // Direcciones con su largo: se pasan como diferencia de dos puntos.
    this.paredDerecha.copy(ubicacion.centro).add(ubicacion.derecha).applyMatrix4(this.inversa).sub(this.paredCentro);
    this.paredArriba.copy(ubicacion.centro).add(ubicacion.arriba).applyMatrix4(this.inversa).sub(this.paredCentro);
    this.paredAtras.copy(ubicacion.atras).applyQuaternion(this.inversaGiro);
    this.paredOrientacion.copy(this.inversaGiro).multiply(ubicacion.orientacion);
  }

  /** Ubica cada pieza. */
  actualizar(estado: EstadoCubo): void {
    const { segundos, ubicacionPared: ubicacion, fundido } = estado;
    const fases = fasesPared(estado.pared, estado.paredDeja, this.fases);
    // Lo que es pared deja de respirar en conjunto y de reaccionar al cursor.
    const comoCubo = 1 - suavizar(fases.forma);
    const conPared = fases.aplanado > 0;
    const pulso =
      1 +
      Math.sin((segundos * VUELTA) / respiracion.periodoGlobal) * respiracion.amplitudGlobal * comoCubo;
    const velocidadOnda = VUELTA / respiracion.periodo;
    const rangoOnda = 1 - respiracion.escalaMin;
    // Afuera, las piezas casi pegadas entran y salen de su cara; adentro, se achican y respiran.
    const adentro = suavizar(limitar(estado.pasillo, 0, 1));
    const conRelieve = adentro < 1 && respiracion.relieve.amplitud > 0;
    const pesoRelieve = (1 - adentro) * comoCubo;
    const escalonado = Math.min(1, entrada.stagger / entrada.duration);
    const tramoPieza = Math.max(1e-6, 1 - escalonado);
    const fuerzaCursor = suavizar(estado.fuerzaCursor) * comoCubo;
    const conCursor = fuerzaCursor > 0.001;
    const temblor = estado.cercania * comoCubo;
    const conTemblor = temblor > 0.001;
    const fuerzaOrbita = estado.fuerzaOrbita * comoCubo;
    const conOrbita = fuerzaOrbita > 0.001 && estado.orbita !== 0;
    const tiempoTemblor = segundos * VELOCIDAD_VIBRACION;
    const conMemoria = estado.memoria > 0.001;
    const conEstela = Math.abs(estado.estela) > 0.001;
    const separacionEstela = 1 + Math.abs(estado.estela) * estela.separar;
    if (conEstela) {
      // "Abajo" de la pantalla, en coordenadas del cubo, que está girado.
      this.abajoLocal.copy(ABAJO).applyQuaternion(this.orientacion.copy(this.grupo.quaternion).invert());
    }

    // Pared: lo común a todas las piezas en este cuadro.
    const { columnas, filas } = this.lugares;
    const medioColumnas = (columnas - 1) / 2;
    const medioFilas = (filas - 1) / 2;
    const relleno = pared.relleno[0] + (pared.relleno[1] - pared.relleno[0]) * fases.cierre;
    const escalaPared = (ubicacion.celda * A_LOCAL * relleno) / this.tamanoPieza;
    const [arcoMin, arcoMax] = pared.aplanar.arco;
    const aplanadoTramo = Math.max(1e-6, pared.aplanar.tramo);
    const giroTramo = Math.max(1e-6, pared.girar.tramo);
    if (conPared) this.ubicarPared(ubicacion);
    const arcoMinimo = arcoMin * A_LOCAL;
    const arcoRango = (arcoMax - arcoMin) * A_LOCAL;
    const vuelve = 1 - suavizar(fases.deja);
    this.uniformes.uNeutro.value = estado.neutro;

    // Pasillo: los ejes de la pantalla y la cámara, en coordenadas del cubo (que puede estar girado).
    this.grupo.updateWorldMatrix(true, false);
    this.inversa.copy(this.grupo.matrixWorld).invert();
    this.camaraLocal.copy(estado.camara).applyMatrix4(this.inversa);
    this.grupo.getWorldQuaternion(this.giroMundo).invert();
    this.ejeAncho.set(1, 0, 0).applyQuaternion(this.giroMundo);
    this.ejeAlto.set(0, 1, 0).applyQuaternion(this.giroMundo);
    this.ejeFondo.set(0, 0, 1).applyQuaternion(this.giroMundo);
    const pasillo = estado.pasillo;
    const conPasillo = pasillo > 0.001;
    const tramoPasillo = Math.max(1e-6, viaje.pasillo.tramo);
    // Adentro, con una cara de frente: la pared y las luces de esa cara.
    if (conPasillo) {
      const cara = ((Math.round(this.grupo.rotation.y / CUARTO_DE_VUELTA) % 4) + 4) % 4;
      this.usarCara(cara, ubicacion.origen, ubicacion.celda);
      this.actualizarLuces(estado.luces, estado.capas);
    }
    // Con movimiento reducido la imagen aparece con las piezas, que ya llegan de frente.
    // Al desarmarse antes de S04, las piezas dejan de mostrar la imagen.
    this.uniformes.uMezcla.value = (fundido ? fases.aplanado : Math.min(1, fases.giro * 5)) * (1 - fases.deja);
    this.uniformes.uCierre.value = fases.cierre;

    // Ventana: el frente avanza con el cursor encima y retrocede al moverlo o al irse.
    const pasoSegundos =
      this.segundosPrevios < 0 ? 0 : limitar(segundos - this.segundosPrevios, 0, PASO_MAXIMO_S);
    this.segundosPrevios = segundos;
    const conVentana = ventana.activa && (conCursor || this.hayAbiertas);
    let ejeU = 0;
    let ejeV = 1;
    let ejeNormal = 2;
    let haciaAfuera = 1;
    if (ventana.activa) {
      if (conCursor) {
        this.cursorMundo.copy(estado.cursor).applyMatrix4(this.grupo.matrixWorld);
        const recorrido = this.cursorPrevio.distanceTo(this.cursorMundo) / A_ESCENA;
        this.frente = limitar(
          this.frente + pasoSegundos / ventana.duracion - recorrido * ventana.reinicio,
          0,
          1 + ventana.suave,
        );
      } else {
        this.frente = Math.max(0, this.frente - pasoSegundos / ventana.retorno);
      }
      this.cursorPrevio.copy(this.cursorMundo);
      // La cara por la que entra el rayo: la ventana se alinea con su grilla.
      const { x, y, z } = estado.direccionCursor;
      ejeNormal = Math.abs(x) >= Math.abs(y) && Math.abs(x) >= Math.abs(z) ? 0 : Math.abs(y) >= Math.abs(z) ? 1 : 2;
      ejeU = (ejeNormal + 1) % 3;
      ejeV = (ejeNormal + 2) % 3;
      // La cara mira contra el rayo.
      haciaAfuera = estado.direccionCursor.getComponent(ejeNormal) > 0 ? -1 : 1;
      // Centro: donde el rayo toca la cara real, sin pasar el borde. Así no se abre la arista.
      const avance =
        (haciaAfuera * this.mitad - estado.cursor.getComponent(ejeNormal)) /
        estado.direccionCursor.getComponent(ejeNormal);
      this.centroVentana.copy(estado.cursor).addScaledVector(estado.direccionCursor, avance);
      const tope = Math.max(0, this.mitad - ventana.radio - ventana.orilla);
      this.centroVentana.setComponent(ejeU, limitar(this.centroVentana.getComponent(ejeU), -tope, tope));
      this.centroVentana.setComponent(ejeV, limitar(this.centroVentana.getComponent(ejeV), -tope, tope));
    }
    let abiertas = false;

    for (let indice = 0; indice < this.cantidad; indice++) {
      const distancia = this.distancias[indice] ?? 0;
      const azar = this.azar[indice] ?? 0;
      const onda = Math.sin(
        segundos * velocidadOnda -
          distancia * respiracion.retrasoPorDistancia +
          azar * respiracion.desfaseAzar,
      );
      const escalaOnda = (respiracion.escalaMin + rangoOnda * (0.5 + 0.5 * onda)) * respiracion.escalaAdentro;
      let escala = 1 + (escalaOnda - 1) * adentro;
      if (this.esBorde[indice] === 0) escala *= respiracion.escalaInterior;

      if (estado.entrada < 1) {
        const retraso = (distancia / this.distanciaMaxima) * escalonado;
        escala *= suavizar(limitar((estado.entrada - retraso) / tramoPieza, 0, 1));
      }

      const base = indice * 3;
      this.posicion
        .set(
          this.posiciones[base] ?? 0,
          this.posiciones[base + 1] ?? 0,
          this.posiciones[base + 2] ?? 0,
        )
        .multiplyScalar(pulso * (1 + estado.pulso * (0.7 + 0.6 * azar)));

      // Relieve: la pieza entra y sale de su cara, cada una a su ritmo. Se desliza junto a sus
      // vecinas, sin encimarse.
      if (conRelieve) {
        const fase = segundos * (this.velocidadRelieve[indice] ?? 0) + (this.faseRelieve[indice] ?? 0);
        const vaiven =
          (Math.sin(fase) + RELIEVE_SEGUNDO_PESO * Math.sin(fase * RELIEVE_SEGUNDO_RITMO + azar * VUELTA)) /
          (1 + RELIEVE_SEGUNDO_PESO);
        const eje = this.ejeRelieve[indice] ?? 0;
        const corrimiento = vaiven * (this.amplitudRelieve[indice] ?? 0) * (this.sentidoRelieve[indice] ?? 1) * pesoRelieve;
        this.posicion.setComponent(eje, this.posicion.getComponent(eje) + corrimiento);
      }

      // Arrastre fuerte: algunas piezas quedan corridas y vuelven de a poco.
      let giroMemoria = 0;
      if (conMemoria) {
        const base3 = indice * 3;
        const dx = this.desvio[base3] ?? 0;
        const dy = this.desvio[base3 + 1] ?? 0;
        const dz = this.desvio[base3 + 2] ?? 0;
        if (dx !== 0 || dy !== 0 || dz !== 0) {
          const peso = suavizar(estado.memoria);
          this.posicion.x += dx * peso;
          this.posicion.y += dy * peso;
          this.posicion.z += dz * peso;
          giroMemoria = peso * GIRO_MEMORIA * (azar * 2 - 1);
        }
      }

      // Scroll rápido: cada pieza se atrasa un poco distinto, y el cubo se estira.
      if (conEstela) {
        const atraso = estado.estela * estela.atraso * (1 - estela.desorden + estela.desorden * azar);
        this.posicion.multiplyScalar(separacionEstela).addScaledVector(this.abajoLocal, atraso);
      }

      // Cráter: las piezas cerca del rayo del cursor se corren a los costados y se achican,
      // y dejan ver el interior. Se angosta hacia adentro y no pasa del centro: atrás queda cerrado.
      let giroCrater = 0;
      if (conVentana) {
        abiertas = this.abrirVentana(indice, azar, fuerzaCursor, ejeU, ejeV, ejeNormal, haciaAfuera, pasoSegundos, estado) || abiertas;
        const valor = this.abierto[indice] ?? 0;
        if (valor > 0) {
          const efecto = suavizar(valor);
          const base3 = indice * 3;
          this.posicion.x += (this.salidaVentana[base3] ?? 0) * efecto;
          this.posicion.y += (this.salidaVentana[base3 + 1] ?? 0) * efecto;
          this.posicion.z += (this.salidaVentana[base3 + 2] ?? 0) * efecto;
          escala *= 1 - efecto * ventana.achicar;
        }
      } else if (conCursor && !ventana.activa) {
        this.relativo.copy(this.posicion).sub(estado.cursor);
        const adentro = this.relativo.dot(estado.direccionCursor);
        if (adentro < PROFUNDIDAD_CRATER) {
          // Lo que la pieza está corrida del eje del rayo.
          this.lateral.copy(estado.direccionCursor).multiplyScalar(-adentro).add(this.relativo);
          const aparte = this.lateral.length();
          const hondo = limitar(adentro / PROFUNDIDAD_CRATER, 0, 1);
          const radio = cursor.radio * (1 - cursor.cono * hondo);
          if (aparte < radio) {
            // Abierto del todo hasta `firme`; de ahí al fondo se cierra de a poco.
            const cierre = limitar((hondo - cursor.firme) / Math.max(1e-6, 1 - cursor.firme), 0, 1);
            const efecto = fuerzaCursor * suavizar(1 - aparte / radio) * (1 - suavizar(cierre));
            if (aparte > RADIO_MINIMO) {
              this.posicion.addScaledVector(this.lateral, (efecto * cursor.empuje) / aparte);
            }
            // Y saltan hacia la cámara (contra el rayo): el cráter estalla, no solo se hunde.
            this.posicion.addScaledVector(estado.direccionCursor, -efecto * cursor.salida);
            escala *= 1 - efecto * cursor.achicar;
            giroCrater = efecto * GIRO_CURSOR * (azar * 2 - 1);
          }
        }
      }

      // Órbita: las piezas cerca del eje del cursor giran a su alrededor. Cada una con su eje,
      // inclinado al azar respecto del rayo, y su ritmo: caótico pero continuo, sin saltos.
      let giroPropioOrbita = 0;
      if (conOrbita) {
        this.relativo.copy(this.posicion).sub(estado.puntoCercano);
        const sobreEje = this.relativo.dot(estado.direccionCursor);
        this.lateral.copy(estado.direccionCursor).multiplyScalar(-sobreEje).add(this.relativo);
        const aparte = this.lateral.length();
        if (aparte < orbita.radio) {
          const peso = fuerzaOrbita * suavizar(1 - aparte / orbita.radio);
          const base3 = indice * 3;
          this.ejePieza
            .set(this.ejeOrbita[base3] ?? 0, this.ejeOrbita[base3 + 1] ?? 0, this.ejeOrbita[base3 + 2] ?? 0)
            .multiplyScalar(orbita.caos)
            .add(estado.direccionCursor)
            .normalize();
          const angulo = estado.orbita * (this.ritmoOrbita[indice] ?? 1);
          this.giroOrbita.setFromAxisAngle(this.ejePieza, angulo);
          // Se acercan y se alejan del eje mientras giran.
          const oleaje = 1 + orbita.oleaje * Math.sin(angulo * 1.7 + azar * VUELTA);
          this.lateralGirado.copy(this.lateral).applyQuaternion(this.giroOrbita).multiplyScalar(oleaje);
          this.posicion.addScaledVector(this.lateralGirado.sub(this.lateral), peso);
          giroPropioOrbita = angulo * orbita.giroPropio * peso;
        }
      }

      // Temblor: más fuerte en las piezas del lado del cursor. Dos senos por eje, sin patrón visible.
      let giroTemblorX = 0;
      let giroTemblorY = 0;
      if (conTemblor) {
        const lejania = limitar(this.posicion.distanceTo(estado.puntoCercano) / piezas.lado, 0, 1);
        const fuerza = temblor * (1 - (1 - vibracion.lejos) * lejania);
        const fase = azar * 37 + indice;
        const temblorX = Math.sin(tiempoTemblor + fase) + 0.5 * Math.sin(tiempoTemblor * 2.3 + fase * 1.7);
        const temblorY = Math.sin(tiempoTemblor * 1.13 + fase * 2.1) + 0.5 * Math.sin(tiempoTemblor * 2.7 + fase);
        const temblorZ = Math.sin(tiempoTemblor * 0.91 + fase * 3.3) + 0.5 * Math.sin(tiempoTemblor * 1.9 + fase * 0.6);
        // Los dos senos suman hasta 1,5: se normaliza para que `amplitud` sea el máximo.
        const paso = (fuerza * vibracion.amplitud) / 1.5;
        this.posicion.x += temblorX * paso;
        this.posicion.y += temblorY * paso;
        this.posicion.z += temblorZ * paso;
        giroTemblorX = (temblorY / 1.5) * fuerza * GIRO_VIBRACION;
        giroTemblorY = (temblorZ / 1.5) * fuerza * GIRO_VIBRACION;
      }

      let rotacion = this.rotacionNula;
      const giroPropio = giroCrater + giroMemoria + giroPropioOrbita;
      if (giroPropio !== 0 || conTemblor) {
        this.giro.set(giroPropio + giroTemblorX, giroPropio * 0.7 + giroTemblorY, 0);
        rotacion = this.rotacion.setFromEuler(this.giro);
      }
      // Pasillo: las piezas se corren hacia afuera del eje de la cámara, en anillos cuadrados.
      // De 0 a `alcance` pasan a ocupar de `radio` a `alcance`: el centro queda libre.
      // Se abren primero las del centro y las de la cara de adelante.
      if (conPasillo) {
        const ancho = this.posicion.dot(this.ejeAncho);
        const alto = this.posicion.dot(this.ejeAlto);
        const lejos = Math.max(Math.abs(ancho), Math.abs(alto));
        if (lejos < ALCANCE_PASILLO) {
          const delCentro = lejos / ALCANCE_PASILLO;
          const fondo = limitar((this.mitad - this.posicion.dot(this.ejeFondo)) / (2 * this.mitad), 0, 1);
          const retardo =
            (viaje.pasillo.retardoCentro * delCentro + viaje.pasillo.retardoFondo * fondo) / PESO_RETARDO;
          let abierta = suavizar(limitar((pasillo - retardo * (1 - tramoPasillo)) / tramoPasillo, 0, 1));
          // Puertas de S04: se cierran cuando la pared de S03 vuelve y se abren con su paso.
          const capa = this.capa[indice] ?? -1;
          if (capa >= 0 && fases.deja > 0) {
            const puerta = 1 - fases.deja * (1 - suavizar(estado.capas[capa] ?? 0));
            abierta *= puerta;
            if (puerta < 1) {
              // Como hojas de una puerta: giran sobre su eje vertical y se van hacia el fondo y vuelven.
              const lado = ancho < 0 ? -1 : 1;
              this.posicion.addScaledVector(this.ejeFondo, -Math.sin(Math.PI * puerta) * ARCO_CAPA * (0.6 + 0.4 * azar));
              this.giroPared.setFromAxisAngle(this.ejeAlto, lado * CUARTO_DE_VUELTA * puerta);
              rotacion = this.rotacion.copy(rotacion).premultiply(this.giroPared);
            }
          }
          if (abierta > 0) {
            const nuevo = lejos + abierta * RADIO_PASILLO * (1 - delCentro);
            let factor = nuevo / Math.max(lejos, RADIO_MINIMO) - 1;
            let dirAncho = ancho;
            let dirAlto = alto;
            if (lejos < RADIO_MINIMO) {
              // Sobre el eje: sale hacia un lado al azar.
              dirAncho = Math.cos(azar * VUELTA) * nuevo;
              dirAlto = Math.sin(azar * VUELTA) * nuevo;
              factor = 1;
            }
            this.posicion.addScaledVector(this.ejeAncho, dirAncho * factor);
            this.posicion.addScaledVector(this.ejeAlto, dirAlto * factor);
            // Apretadas contra la pared: más chicas, para que no se encimen.
            const apretar = (ALCANCE_PASILLO - RADIO_PASILLO) / ALCANCE_PASILLO;
            escala *= 1 - abierta * (1 - apretar) * viaje.pasillo.achicar;
          }
        }
      }


      // Pared: la pieza viaja a su celda y gira para mostrar su parte de la imagen. Antes de S04 vuelve.
      const columnaPared = this.lugares.columna[indice] ?? FUERA_DE_PARED;
      if (conPared && columnaPared !== FUERA_DE_PARED) {
        const viajePieza =
          suavizar(
            limitar(
              (fases.aplanado -
                ((this.lugares.retardoAplanar[indice] ?? 0) * pared.aplanar.distancia + azar * pared.aplanar.azar)) /
                aplanadoTramo,
              0,
              1,
            ),
          ) * vuelve;
        if (viajePieza > 0) {
          this.enPared
            .copy(this.paredCentro)
            .addScaledVector(this.paredDerecha, columnaPared - medioColumnas)
            .addScaledVector(this.paredArriba, (this.lugares.fila[indice] ?? 0) - medioFilas);

          if (fundido) {
            // Se achica en su lugar y crece en la pared, ya de frente. Sin arco ni giro.
            if (viajePieza < 0.5) {
              escala *= 1 - suavizar(viajePieza * 2);
            } else {
              this.posicion.copy(this.enPared);
              escala = escalaPared * suavizar(viajePieza * 2 - 1);
              rotacion = this.rotacion.copy(this.paredOrientacion);
            }
          } else {
            // En la pared llega con la cara de adelante hacia abajo y gira para mostrar la imagen.
            const giro = suavizar(
              limitar(
                (fases.giro - (this.lugares.retardoGiro[indice] ?? 0) * pared.girar.distancia - azar * pared.girar.azar) /
                  giroTramo,
                0,
                1,
              ),
            );
            const arco = Math.sin(Math.PI * viajePieza);
            this.posicion.lerp(this.enPared, viajePieza);
            // Arco hacia la cámara durante el viaje.
            this.posicion.addScaledVector(this.paredAtras, -arco * (arcoMinimo + azar * arcoRango));
            escala += (escalaPared - escala) * viajePieza;
            this.giroPared.setFromAxisAngle(EJE_X, CUARTO_DE_VUELTA * (1 - giro)).premultiply(this.paredOrientacion);
            this.rotacion.copy(rotacion).slerp(this.giroPared, viajePieza);
            this.giroViaje.setFromAxisAngle(EJE_Y, arco * (azar - 0.5) * pared.aplanar.vuelta);
            rotacion = this.rotacion.multiply(this.giroViaje);
          }
        }
      }

      // Cerca de la cámara: se achica hasta desaparecer antes de atravesar la lente.
      const aLaCamara = this.posicion.distanceTo(this.camaraLocal);
      if (aLaCamara < CERCA_MAX) {
        escala *= suavizar(limitar((aLaCamara - CERCA_MIN) / (CERCA_MAX - CERCA_MIN), 0, 1));
      }

      this.escala.setScalar(escala);
      this.matriz.compose(this.posicion, rotacion, this.escala);
      this.malla.setMatrixAt(indice, this.matriz);
    }
    this.hayAbiertas = abiertas;
    this.malla.instanceMatrix.needsUpdate = true;
  }

  /**
   * Ventana: cuánto se abre esta pieza en este cuadro. Abre cuando le llega el frente: primero el
   * centro de la cara y la capa de afuera, después los anillos de alrededor y las capas de adentro.
   * Se desliza en línea recta hacia el borde más cercano de la ventana, sin girar.
   * Devuelve si quedó abierta.
   */
  private abrirVentana(
    indice: number,
    azar: number,
    fuerzaCursor: number,
    ejeU: number,
    ejeV: number,
    ejeNormal: number,
    haciaAfuera: number,
    pasoSegundos: number,
    estado: EstadoCubo,
  ): boolean {
    let meta = 0;
    let anchoU = 0;
    let anchoV = 0;
    let radio = 0;
    if (fuerzaCursor > 0.001) {
      // Hondura desde la cara real, no desde la caja agrandada del cursor.
      const adentro = this.mitad - haciaAfuera * this.posicion.getComponent(ejeNormal);
      if (adentro < ventana.profundidad) {
        const hondo = limitar(adentro / ventana.profundidad, 0, 1);
        radio = ventana.radio * (1 - ventana.cono * hondo);
        // Lo que la pieza está corrida del centro, medido sobre la grilla de la cara.
        anchoU = this.posicion.getComponent(ejeU) - this.centroVentana.getComponent(ejeU);
        anchoV = this.posicion.getComponent(ejeV) - this.centroVentana.getComponent(ejeV);
        const anillo = Math.max(Math.abs(anchoU), Math.abs(anchoV)) / radio;
        if (anillo < 1) {
          const turno = anillo * (1 - ventana.capas) + hondo * ventana.capas;
          meta = fuerzaCursor * limitar((this.frente - turno) / ventana.suave, 0, 1);
        }
      }
    }
    let valor = this.abierto[indice] ?? 0;
    if (meta > valor) {
      // Recién empieza a abrirse: se fija hacia dónde sale, así no salta si el cursor se mueve.
      if (valor < 0.01) {
        const porU = Math.abs(anchoU) > Math.abs(anchoV) || (anchoU === anchoV && azar < 0.5);
        const ancho = porU ? anchoU : anchoV;
        const sentido = ancho === 0 ? (azar < 0.5 ? -1 : 1) : Math.sign(ancho);
        const distancia = Math.max(0, radio - Math.abs(ancho)) + ventana.borde;
        this.empujeVentana.set(0, 0, 0).setComponent(porU ? ejeU : ejeV, sentido * distancia);
        // Y suben un poco hacia la cámara, para pasar por encima del borde.
        this.empujeVentana.addScaledVector(estado.direccionCursor, -ventana.salida);
        this.salidaVentana.set([this.empujeVentana.x, this.empujeVentana.y, this.empujeVentana.z], indice * 3);
      }
      valor += (meta - valor) * Math.min(1, pasoSegundos * ventana.subida);
    } else {
      valor = Math.max(meta, valor - pasoSegundos / ventana.retorno);
    }
    if (valor < 0.001) valor = 0;
    this.abierto[indice] = valor;
    return valor > 0;
  }

  /**
   * Reflejos del estudio propios del material. Con el entorno de la escena, three usa
   * `scene.environmentIntensity` y no la del material: así vale `material.envMapIntensity`.
   */
  usarEntorno(textura: Texture): void {
    this.material.envMap = textura;
    this.material.needsUpdate = true;
  }

  /** Fracción de los reflejos del estudio: adentro del cubo bajan. Cambia un uniforme, no el shader. */
  fijarReflejos(fraccion: number): void {
    this.material.envMapIntensity = material.envMapIntensity * fraccion;
  }

  soltar(): void {
    this.geometria.dispose();
    this.material.dispose();
    this.cepillado.dispose();
    this.malla.dispose();
  }
}
