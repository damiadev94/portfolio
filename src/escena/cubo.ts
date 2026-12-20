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
import { progresoLinea } from '../lib/pasos';
import {
  asignarPared,
  crearUniformesPared,
  fasesPared,
  sumarImagen,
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
  enfoque,
  armado,
  pared,
  viaje,
} = controlesCubo;
/** De unidades de escena a unidades del cubo (piezas.lado). */
const A_LOCAL = piezas.lado / viaje.lado;
const RADIO_PASILLO = viaje.pasillo.radio * A_LOCAL;
const ALCANCE_PASILLO = Math.max(RADIO_PASILLO + 1e-3, viaje.pasillo.alcance * A_LOCAL);
const CERCA_MAX = viaje.cerca.max * A_LOCAL;
const CERCA_MIN = Math.min(CERCA_MAX - 1e-3, viaje.cerca.min * A_LOCAL);
const PESO_RETARDO = viaje.pasillo.retardoCentro + viaje.pasillo.retardoFondo;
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
 * Dónde está la pared de S03 en el mundo, de frente a la cámara.
 * La arma inicio.ts con el lugar que marca el HTML.
 */
export interface UbicacionPared {
  /** Centro de la capa de adelante. */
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
}

export interface EstadoCubo {
  /** Tiempo de la respiración. Quieto, deja de avanzar. */
  segundos: number;
  /** De 0 a 1: las piezas crecen desde el centro. 1 es el cubo armado. */
  entrada: number;
  /** De 0 a 1: S02 en calma, el cubo se achica (enfoque.escala). */
  enfoque: number;
  /** De 0 a 1: avance de S03 fija. Las fases de la pared salen de acá. */
  pared: number;
  /** De 0 a 1: S04 vuelve a armar el cubo desde la pared, una capa por paso. */
  armado: number;
  /** Movimiento reducido: cubo y pared se funden pieza por pieza, sin arco ni giros. */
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
  /** Capa de cada pieza para el armado de S04: 0 abajo. */
  private readonly capa: Uint8Array;
  /** Hacia dónde se corre cada pieza después de un arrastre fuerte. Cero en las que no se corren. */
  private readonly desvio: Float32Array;
  /** Eje propio de cada pieza para girar alrededor del cursor (sin el del rayo) y su ritmo con signo. */
  private readonly ejeOrbita: Float32Array;
  private readonly ritmoOrbita: Float32Array;
  private readonly ejePieza = new Vector3();
  private readonly lateralGirado = new Vector3();
  private readonly giroOrbita = new Quaternion();
  private readonly distanciaMaxima: number;
  private readonly lugares: LugaresPared;
  /** aImg: columna / columnas, fila / filas y cuánto muestra la imagen (solo la capa de adelante). */
  private readonly atributoImagen: InstancedBufferAttribute;
  private readonly uniformes: UniformesPared;
  private readonly tamanoPieza: number;
  private readonly fases: FasesPared = { aplanado: 0, giro: 0, cierre: 0, forma: 0 };
  private ultimoArmado = -1;

  private readonly matriz = new Matrix4();
  private readonly inversa = new Matrix4();
  private readonly rotacionNula = new Quaternion();
  private readonly rotacion = new Quaternion();
  private readonly giro = new Euler();
  private readonly enMundo = new Vector3();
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

  /**
   * @param columnas y @param filas de la pared de S03: columnas × filas × capas tiene que dar porLado³.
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
    this.capa = new Uint8Array(this.cantidad);
    this.desvio = new Float32Array(this.cantidad * 3);
    this.ejeOrbita = new Float32Array(this.cantidad * 3);
    this.ritmoOrbita = new Float32Array(this.cantidad);
    for (let n = 0; n < this.cantidad; n++) {
      this.ejeOrbita.set([Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1], n * 3);
      const sentido = Math.random() < orbita.contrarias ? -1 : 1;
      this.ritmoOrbita[n] = sentido * (1 - orbita.variacion + 2 * orbita.variacion * Math.random());
    }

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
          this.azar[indice] = Math.random();
          this.capa[indice] = Math.floor((j * armado.capas) / porLado);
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
          indice++;
        }
      }
    }
    this.distanciaMaxima = distanciaMaxima;

    // Pared de S03: lugar de cada pieza y la imagen en la cara de adelante.
    this.lugares = asignarPared(this.posiciones, separacion, columnas, filas);
    const datosImagen = new Float32Array(this.cantidad * 3);
    for (let n = 0; n < this.cantidad; n++) {
      datosImagen[n * 3] = (this.lugares.columna[n] ?? 0) / columnas;
      datosImagen[n * 3 + 1] = (this.lugares.fila[n] ?? 0) / filas;
      datosImagen[n * 3 + 2] = this.lugares.capa[n] === 0 ? 1 : 0;
    }
    this.atributoImagen = new InstancedBufferAttribute(datosImagen, 3);
    this.atributoImagen.setUsage(DynamicDrawUsage);
    this.geometria.setAttribute('aImg', this.atributoImagen);
    this.uniformes = crearUniformesPared(imagen, tamano, this.lugares);
    sumarImagen(this.material, this.uniformes);
  }

  /** Fases de la pared del último cuadro. */
  get fasesPared(): Readonly<FasesPared> {
    return this.fases;
  }

  /**
   * Cuánto muestra la imagen cada pieza de adelante: baja a 0 cuando su capa vuelve al cubo en S04.
   * Así, ya en el cubo, ninguna cara de abajo muestra un pedazo de imagen.
   */
  private actualizarImagen(armadoS04: number): void {
    if (armadoS04 === this.ultimoArmado) return;
    this.ultimoArmado = armadoS04;
    const datos = this.atributoImagen.array as Float32Array;
    for (let n = 0; n < this.cantidad; n++) {
      if (this.lugares.capa[n] !== 0) continue;
      const armada = suavizar(progresoLinea(armadoS04, this.capa[n] ?? 0, armado.capas));
      datos[n * 3 + 2] = 1 - armada;
    }
    this.atributoImagen.needsUpdate = true;
  }

  /** Pasa la ubicación de la pared a coordenadas del cubo, que está girado. */
  private ubicarPared(ubicacion: UbicacionPared): void {
    this.grupo.updateMatrixWorld();
    this.inversa.copy(this.grupo.matrixWorld).invert();
    this.inversaGiro.copy(this.grupo.quaternion).invert();
    this.paredCentro.copy(ubicacion.centro).applyMatrix4(this.inversa);
    this.paredDerecha.copy(ubicacion.derecha).applyQuaternion(this.inversaGiro);
    this.paredArriba.copy(ubicacion.arriba).applyQuaternion(this.inversaGiro);
    this.paredAtras.copy(ubicacion.atras).applyQuaternion(this.inversaGiro);
    this.paredOrientacion.copy(this.inversaGiro).multiply(ubicacion.orientacion);
  }

  /** Ubica cada pieza. */
  actualizar(estado: EstadoCubo): void {
    const { segundos, ubicacionPared: ubicacion, fundido } = estado;
    const fases = fasesPared(estado.pared, estado.armado, this.fases);
    // Lo que es pared deja de respirar en conjunto y de reaccionar al cursor.
    const comoCubo = 1 - suavizar(fases.forma);
    const conPared = fases.aplanado > 0;
    const pulso =
      1 +
      Math.sin((segundos * VUELTA) / respiracion.periodoGlobal) * respiracion.amplitudGlobal * comoCubo;
    // S02 y S03: más chico. Vuelve a su tamaño a medida que S04 lo arma.
    const tamanoCubo = 1 - (1 - enfoque.escala) * estado.enfoque * (1 - estado.armado);
    const velocidadOnda = VUELTA / respiracion.periodo;
    const rangoOnda = 1 - respiracion.escalaMin;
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
    const escalaPared = (ubicacion.celda * relleno) / this.tamanoPieza;
    const separacionCapas =
      ubicacion.celda *
      (pared.separacionCapas[0] + (pared.separacionCapas[1] - pared.separacionCapas[0]) * fases.cierre);
    const [arcoMin, arcoMax] = pared.aplanar.arco;
    const aplanadoTramo = Math.max(1e-6, pared.aplanar.tramo);
    const giroTramo = Math.max(1e-6, pared.girar.tramo);
    if (conPared) this.ubicarPared(ubicacion);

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
    this.actualizarImagen(estado.armado);
    // Con movimiento reducido la imagen aparece con las piezas, que ya llegan de frente.
    this.uniformes.uMezcla.value = fundido ? fases.aplanado : Math.min(1, fases.giro * 5);
    this.uniformes.uCierre.value = fases.cierre;

    for (let indice = 0; indice < this.cantidad; indice++) {
      const distancia = this.distancias[indice] ?? 0;
      const azar = this.azar[indice] ?? 0;
      const onda = Math.sin(
        segundos * velocidadOnda -
          distancia * respiracion.retrasoPorDistancia +
          azar * respiracion.desfaseAzar,
      );
      let escala = respiracion.escalaMin + rangoOnda * (0.5 + 0.5 * onda);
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
      if (conCursor) {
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
      this.posicion.multiplyScalar(tamanoCubo);
      escala *= tamanoCubo;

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
          const abierta = suavizar(limitar((pasillo - retardo * (1 - tramoPasillo)) / tramoPasillo, 0, 1));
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

      // Cerca de la cámara: se achica hasta desaparecer antes de atravesar la lente.
      const aLaCamara = this.posicion.distanceTo(this.camaraLocal);
      if (aLaCamara < CERCA_MAX) {
        escala *= suavizar(limitar((aLaCamara - CERCA_MIN) / (CERCA_MAX - CERCA_MIN), 0, 1));
      }

      // Pared: la pieza viaja a su celda. En S04 su capa vuelve al cubo cuando entra su paso.
      if (conPared) {
        const enCubo = 1 - suavizar(progresoLinea(estado.armado, this.capa[indice] ?? 0, armado.capas));
        const viaje =
          suavizar(
            limitar(
              (fases.aplanado -
                ((this.lugares.retardoAplanar[indice] ?? 0) * pared.aplanar.distancia +
                  azar * pared.aplanar.azar)) /
                aplanadoTramo,
              0,
              1,
            ),
          ) * enCubo;
        if (viaje > 0) {
          const capaPared = this.lugares.capa[indice] ?? 0;
          this.enPared
            .copy(this.paredCentro)
            .addScaledVector(this.paredDerecha, (this.lugares.columna[indice] ?? 0) - medioColumnas)
            .addScaledVector(this.paredArriba, (this.lugares.fila[indice] ?? 0) - medioFilas)
            .addScaledVector(this.paredAtras, capaPared * separacionCapas);
          let escalaEnPared = escalaPared;
          if (capaPared > 0) escalaEnPared *= 1 - fases.cierre * pared.achicarAtras;

          if (fundido) {
            // Se achica en el cubo y crece en la pared, ya de frente. Sin arco ni giro.
            if (viaje < 0.5) {
              escala *= 1 - suavizar(viaje * 2);
            } else {
              this.posicion.copy(this.enPared);
              escala = escalaEnPared * suavizar(viaje * 2 - 1);
              rotacion = this.rotacion.copy(this.paredOrientacion);
            }
          } else {
            // Gira para mostrar la imagen: en la pared llega con la cara de adelante hacia abajo.
            const giro =
              suavizar(
                limitar(
                  (fases.giro -
                    (this.lugares.retardoGiro[indice] ?? 0) * pared.girar.distancia -
                    azar * pared.girar.azar) /
                    giroTramo,
                  0,
                  1,
                ),
              ) * enCubo;
            const arco = Math.sin(Math.PI * viaje);
            this.posicion.lerp(this.enPared, viaje);
            // Arco hacia la cámara durante el viaje.
            this.posicion.addScaledVector(this.paredAtras, -arco * (arcoMin + azar * (arcoMax - arcoMin)));
            escala += (escalaEnPared - escala) * viaje;
            this.giroPared
              .setFromAxisAngle(EJE_X, CUARTO_DE_VUELTA * (1 - giro))
              .premultiply(this.paredOrientacion);
            this.rotacion.copy(rotacion).slerp(this.giroPared, viaje);
            this.giroViaje.setFromAxisAngle(EJE_Y, arco * (azar - 0.5) * pared.aplanar.vuelta);
            rotacion = this.rotacion.multiply(this.giroViaje);
          }
        }
      }

      this.escala.setScalar(escala);
      this.matriz.compose(this.posicion, rotacion, this.escala);
      this.malla.setMatrixAt(indice, this.matriz);
    }
    this.malla.instanceMatrix.needsUpdate = true;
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
