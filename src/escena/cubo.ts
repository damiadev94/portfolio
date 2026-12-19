/**
 * El cubo: una sola malla instanciada con todas las piezas.
 * Por cuadro solo se recalculan matrices: no se crean objetos.
 * Referencia visual: prototipos/cubo.html.
 */
import {
  CanvasTexture,
  Color,
  DynamicDrawUsage,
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

const {
  piezas,
  material,
  nucleo,
  respiracion,
  entrada,
  apertura,
  cursor,
  vibracion,
  memoria,
  estela,
  orbita,
  enfoque,
  armado,
} = controlesCubo;
const VUELTA = Math.PI * 2;
const RADIANES = Math.PI / 180;
const GIRO_X = apertura.giro[0] * RADIANES;
const GIRO_Y = apertura.giro[1] * RADIANES;
const [DISTANCIA_MIN, DISTANCIA_MAX] = apertura.distancia;
/** Lado de la textura de cepillado, en píxeles. Se repite en cada cara. */
const LADO_CEPILLADO = 256;
const LINEAS_CEPILLADO = 420;
/** Debajo de este radio la pieza está en el centro del hueco y no tiene dirección propia. */
const RADIO_MINIMO = 1e-4;
/** Tope de la corrección de perspectiva para piezas que pasan muy cerca de la cámara. */
const PROFUNDIDAD_MINIMA = 0.5;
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
 * Lado del texto durante la apertura: las piezas que irían hacia ese lado se achican.
 * `eje` 'x' esconde lo que queda a la izquierda de `limite`; 'y', lo que queda abajo.
 * `limite` va en unidades de escena, medido desde el centro del cubo. `peso` de 0 a 1.
 */
export interface Recorte {
  eje: 'x' | 'y';
  limite: number;
  peso: number;
}

/**
 * Hueco que las piezas rodean sin entrar: un rectángulo redondeado en el plano de la pantalla,
 * en unidades de escena, medido desde el centro del cubo.
 */
export interface Hueco {
  x: number;
  y: number;
  mitadAncho: number;
  mitadAlto: number;
}

export interface EstadoCubo {
  /** Tiempo de la respiración. Quieto, deja de avanzar. */
  segundos: number;
  /** De 0 a 1: las piezas crecen desde el centro. 1 es el cubo armado. */
  entrada: number;
  /** De 0 a 1: cuánto está abierto el cubo en conjunto (luz, respiración, cursor). */
  apertura: number;
  /** De 0 a 1: la apertura de cada pieza antes de volver a armarse por capas. */
  aperturaPiezas: number;
  /** De 0 a 1: S04 arma el cubo de abajo hacia arriba, una capa por paso. */
  armado: number;
  recorte: Recorte | null;
  hueco: Hueco | null;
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
  /** Distancia de la cámara al centro del cubo: corrige la perspectiva del hueco y el recorte. */
  profundidad: number;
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

  constructor(porLado: number, segmentosBisel: number, conMaterialFisico: boolean) {
    this.cantidad = porLado ** 3;
    const separacion = piezas.lado / (porLado - 1);
    const tamano = separacion * piezas.tamano;
    const mitad = piezas.lado / 2;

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
  }

  /** Ubica cada pieza. */
  actualizar(estado: EstadoCubo): void {
    const { segundos, recorte, hueco } = estado;
    const progresoApertura = estado.apertura;
    // Abierto, el cubo entero deja de expandirse: solo respiran las piezas.
    const pulso =
      1 +
      Math.sin((segundos * VUELTA) / respiracion.periodoGlobal) *
        respiracion.amplitudGlobal *
        (1 - suavizar(progresoApertura));
    const velocidadOnda = VUELTA / respiracion.periodo;
    const rangoOnda = 1 - respiracion.escalaMin;
    const escalonado = Math.min(1, entrada.stagger / entrada.duration);
    const tramoPieza = Math.max(1e-6, 1 - escalonado);
    const tramoApertura = Math.max(1e-6, 1 - apertura.escalonado);
    const abierto = estado.aperturaPiezas > 0 && progresoApertura > 0;
    // El cursor solo mueve el cubo armado.
    const fuerzaCursor = suavizar(estado.fuerzaCursor) * (1 - suavizar(progresoApertura));
    const conCursor = fuerzaCursor > 0.001;
    const temblor = estado.cercania * (1 - suavizar(progresoApertura));
    const conTemblor = temblor > 0.001;
    const fuerzaOrbita = estado.fuerzaOrbita * (1 - suavizar(progresoApertura));
    const conOrbita = fuerzaOrbita > 0.001 && estado.orbita !== 0;
    const tiempoTemblor = segundos * VELOCIDAD_VIBRACION;
    const conMemoria = estado.memoria > 0.001;
    const conEstela = Math.abs(estado.estela) > 0.001;
    const separacionEstela = 1 + Math.abs(estado.estela) * estela.separar;
    if (conEstela) {
      // "Abajo" de la pantalla, en coordenadas del cubo, que está girado.
      this.abajoLocal.copy(ABAJO).applyQuaternion(this.orientacion.copy(this.grupo.quaternion).invert());
    }
    const ejeRecorte = recorte?.eje === 'y' ? 1 : 0;
    const conRecorte = recorte !== null && recorte.peso > 0;
    const enPantalla = abierto && (conRecorte || hueco !== null);
    if (enPantalla) {
      this.grupo.updateMatrixWorld();
      this.inversa.copy(this.grupo.matrixWorld).invert();
    }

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
      if ((giroPropio !== 0 || conTemblor) && !abierto) {
        this.giro.set(giroPropio + giroTemblorX, giroPropio * 0.7 + giroTemblorY, 0);
        rotacion = this.rotacion.setFromEuler(this.giro);
      }
      // Su propia apertura: en S04 su capa vuelve a armarse cuando entra su paso.
      const armada = suavizar(progresoLinea(estado.armado, this.capa[indice] ?? 0, armado.capas));
      const progresoPieza = abierto ? estado.aperturaPiezas * (1 - armada) : 0;
      if (progresoPieza > 0) {
        // Cada pieza arranca en su momento: el cubo se abre de a poco, no en bloque.
        const propio = suavizar(
          limitar((progresoPieza - azar * apertura.escalonado) / tramoApertura, 0, 1),
        );
        const alejar = DISTANCIA_MIN - 1 + azar * (DISTANCIA_MAX - DISTANCIA_MIN);
        this.posicion.multiplyScalar(1 + propio * alejar);
        escala *=
          1 - propio * (this.esBorde[indice] === 1 ? apertura.achicarExterior : apertura.achicarInterior);
        this.giro.set(
          propio * azar * GIRO_X + giroCrater + giroMemoria,
          propio * azar * GIRO_Y + (giroCrater + giroMemoria) * 0.7,
          0,
        );
        rotacion = this.rotacion.setFromEuler(this.giro);

        if (enPantalla) {
          this.enMundo.copy(this.posicion).applyMatrix4(this.grupo.matrixWorld);
          // Perspectiva: lo que está más cerca de la cámara se ve más lejos del centro.
          const perspectiva =
            estado.profundidad / Math.max(PROFUNDIDAD_MINIMA, estado.profundidad - this.enMundo.z);
          const pantallaX = this.enMundo.x * perspectiva;
          const pantallaY = this.enMundo.y * perspectiva;

          if (hueco) {
            // Las piezas que caerían en el hueco se corren hacia afuera, rodeándolo.
            // r' = (r^n + 1)^(1/n): nada queda adentro y lo de lejos casi no se mueve.
            // El hueco se libera antes que la apertura: cuando el cubo va por la mitad, ya no
            // queda ninguna pieza adentro, aunque todavía no se haya separado del todo.
            const peso = suavizar(limitar(Math.max(propio, progresoPieza) * 2, 0, 1));
            const forma = enfoque.forma;
            const dx = (pantallaX - hueco.x) / hueco.mitadAncho;
            const dy = (pantallaY - hueco.y) / hueco.mitadAlto;
            const radio = (Math.abs(dx) ** forma + Math.abs(dy) ** forma) ** (1 / forma);
            const nuevo = (radio ** forma + 1) ** (1 / forma);
            let destinoX: number;
            let destinoY: number;
            if (radio > RADIO_MINIMO) {
              destinoX = (dx * nuevo) / radio;
              destinoY = (dy * nuevo) / radio;
            } else {
              // Justo en el centro: sale hacia el lado que le toca por su azar.
              destinoX = azar < 0.5 ? -nuevo : nuevo;
              destinoY = 0;
            }
            const finalX = (hueco.x + destinoX * hueco.mitadAncho) / perspectiva;
            const finalY = (hueco.y + destinoY * hueco.mitadAlto) / perspectiva;
            this.enMundo.x += (finalX - this.enMundo.x) * peso;
            this.enMundo.y += (finalY - this.enMundo.y) * peso;
            this.posicion.copy(this.enMundo).applyMatrix4(this.inversa);
          }

          if (conRecorte && recorte) {
            const valor = (ejeRecorte === 1 ? this.enMundo.y : this.enMundo.x) * perspectiva;
            const visible = suavizar(limitar((valor - recorte.limite) / apertura.bordeTexto, 0, 1));
            // Al cubo: a medio camino ya es chica, y no quedan puntitos sobre el texto.
            escala *= (1 - propio * recorte.peso * (1 - visible)) ** 3;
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

  soltar(): void {
    this.geometria.dispose();
    this.material.dispose();
    this.cepillado.dispose();
    this.malla.dispose();
  }
}
