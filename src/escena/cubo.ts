/**
 * El cubo: una sola malla instanciada con todas las piezas.
 * Por cuadro solo se recalculan matrices: no se crean objetos.
 * Referencia visual: prototipos/cubo.html.
 */
import {
  Color,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cubo as controlesCubo } from '../config/controles';

const { piezas, material, nucleo, respiracion, entrada } = controlesCubo;
const VUELTA = Math.PI * 2;

/** Suave al llegar, sin rebote. */
function salidaCubica(valor: number): number {
  return 1 - (1 - valor) ** 3;
}

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(maximo, Math.max(minimo, valor));
}

export class Cubo {
  /** Lo que gira: el controlador de la escena cambia su rotación. */
  readonly grupo = new Group();

  private readonly malla: InstancedMesh;
  private readonly geometria: RoundedBoxGeometry;
  private readonly material: MeshStandardMaterial;
  private readonly cantidad: number;
  /** Posiciones de reposo, de a tres valores por pieza. */
  private readonly posiciones: Float32Array;
  private readonly distancias: Float32Array;
  private readonly esBorde: Uint8Array;
  private readonly azar: Float32Array;
  private readonly distanciaMaxima: number;

  private readonly matriz = new Matrix4();
  private readonly rotacionNula = new Quaternion();
  private readonly posicion = new Vector3();
  private readonly escala = new Vector3();

  constructor(porLado: number, segmentosBisel: number) {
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
    this.material = new MeshStandardMaterial({
      // El color de cada pieza va por instancia: el material queda en blanco.
      color: 0xffffff,
      metalness: material.metalness,
      roughness: material.roughness,
    });
    this.malla = new InstancedMesh(this.geometria, this.material, this.cantidad);
    this.malla.castShadow = true;
    this.malla.instanceMatrix.setUsage(DynamicDrawUsage);
    this.grupo.add(this.malla);

    this.posiciones = new Float32Array(this.cantidad * 3);
    this.distancias = new Float32Array(this.cantidad);
    this.esBorde = new Uint8Array(this.cantidad);
    this.azar = new Float32Array(this.cantidad);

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
          distanciaMaxima = Math.max(distanciaMaxima, distancia);

          // Afuera metal; adentro se mezcla con el acento según la cercanía al centro.
          const cercania = 1 - distancia / nucleo.radio;
          const mezcla = borde ? 0 : Math.min(1, nucleo.mezclaBase + cercania);
          this.malla.setColorAt(indice, color.copy(metal).lerp(acento, mezcla));
          indice++;
        }
      }
    }
    this.distanciaMaxima = distanciaMaxima;
  }

  /**
   * Ubica cada pieza.
   * @param segundos tiempo de la respiración. Quieto, deja de avanzar.
   * @param progresoEntrada de 0 a 1: las piezas crecen desde el centro. 1 es el cubo armado.
   */
  actualizar(segundos: number, progresoEntrada: number): void {
    const pulso =
      1 + Math.sin((segundos * VUELTA) / respiracion.periodoGlobal) * respiracion.amplitudGlobal;
    const velocidadOnda = VUELTA / respiracion.periodo;
    const rangoOnda = 1 - respiracion.escalaMin;
    const escalonado = Math.min(1, entrada.stagger / entrada.duration);
    const tramoPieza = Math.max(1e-6, 1 - escalonado);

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

      if (progresoEntrada < 1) {
        const retraso = (distancia / this.distanciaMaxima) * escalonado;
        escala *= salidaCubica(limitar((progresoEntrada - retraso) / tramoPieza, 0, 1));
      }

      const base = indice * 3;
      this.posicion
        .set(
          this.posiciones[base] ?? 0,
          this.posiciones[base + 1] ?? 0,
          this.posiciones[base + 2] ?? 0,
        )
        .multiplyScalar(pulso);
      this.escala.setScalar(escala);
      this.matriz.compose(this.posicion, this.rotacionNula, this.escala);
      this.malla.setMatrixAt(indice, this.matriz);
    }
    this.malla.instanceMatrix.needsUpdate = true;
  }

  soltar(): void {
    this.geometria.dispose();
    this.material.dispose();
    this.malla.dispose();
  }
}
