/**
 * Prueba "Entrar al cubo": el recorrido de la cámara por el inicio.
 * Una curva (CatmullRomCurve3) con un punto por momento del scroll: el hero, la entrada, adentro (S02),
 * el núcleo (S03), el fondo (S04), la salida por atrás y un giro alrededor del cubo hasta el plano
 * del hero (S05). La mirada sigue otra curva igual, así la cámara nunca gira sobre su eje.
 * Cada punto está atado a un borde de una escena del HTML: se miden de nuevo al cambiar el tamaño.
 * Valores: cubo.viaje en controles.ts.
 */
import { CatmullRomCurve3, Vector3 } from 'three';
import { cubo } from '../config/controles';

const { viaje } = cubo;
type NombreFase = keyof typeof viaje.fases;

export interface FasesViaje {
  /** 0 a 1: el cubo deja de girar solo y queda de frente. 0 en el hero: se puede arrastrar. */
  alinear: number;
  /** 0 a 1: pasillo abierto. */
  pasillo: number;
  /** 0 a 1: luz de adentro (sin sombra, núcleo y niebla cerrada). */
  adentro: number;
  /** 0 a 1: S05, el cubo entero de nuevo con el núcleo encendido. */
  contacto: number;
  /** 0 a 1, lineal: avance de S03 fija. La pared se arma con sus propias fases. */
  pared: number;
  /** 0 a 1: la pared se desarma antes de S04. */
  deja: number;
}

interface Punto {
  nombre: string;
  posicion: Vector3;
  mira: Vector3;
  parada: boolean;
}

function limitar(valor: number): number {
  return Math.min(1, Math.max(0, valor));
}

function suavizar(valor: number): number {
  return valor * valor * (3 - 2 * valor);
}

/** Posición de scroll en que el borde de un elemento queda a `altura` (0 arriba, 1 abajo) de la pantalla. */
function scrollDeBorde(elemento: HTMLElement, borde: 'top' | 'bottom', altura: number, alto: number): number {
  const rect = elemento.getBoundingClientRect();
  const enPagina = (borde === 'top' ? rect.top : rect.bottom) + window.scrollY;
  return enPagina - altura * alto;
}

export class Viaje {
  private readonly curva: CatmullRomCurve3;
  private readonly curvaMira: CatmullRomCurve3;
  private readonly puntos: Punto[];
  /** Posición de scroll de cada punto, creciente. */
  private marcas: number[];
  private readonly indices = new Map<string, number>();

  constructor() {
    const fijos: Punto[] = viaje.puntos.map((punto) => ({
      nombre: punto.nombre,
      posicion: new Vector3(...punto.posicion),
      mira: new Vector3(...punto.mira),
      parada: punto.parada,
    }));
    const rodeo: Punto[] = Array.from({ length: viaje.rodeo.puntos }, (_, indice) => ({
      nombre: `rodeo${indice + 1}`,
      posicion: new Vector3(),
      mira: new Vector3(),
      parada: false,
    }));
    this.puntos = [
      { nombre: 'hero', posicion: new Vector3(), mira: new Vector3(), parada: false },
      ...fijos,
      ...rodeo,
      { nombre: 'fin', posicion: new Vector3(), mira: new Vector3(), parada: false },
    ];
    this.puntos.forEach((punto, indice) => this.indices.set(punto.nombre, indice));
    this.marcas = this.puntos.map((_, indice) => indice);
    // Centrípeta: no hace rulos ni se pasa entre puntos cercanos o repetidos.
    this.curva = new CatmullRomCurve3(
      this.puntos.map((punto) => punto.posicion),
      false,
      'centripetal',
    );
    this.curvaMira = new CatmullRomCurve3(
      this.puntos.map((punto) => punto.mira),
      false,
      'centripetal',
    );
  }

  /**
   * Ubica el hero y el giro de S05 con la cámara del hero (depende del tamaño de la ventana),
   * y mide en qué scroll pasa cada punto.
   * @param inicio posición de la cámara en el hero. Mira al centro del cubo.
   */
  medir(inicio: Vector3, escenas: Record<string, HTMLElement | null>): void {
    const alto = window.innerHeight;
    const maximo = Math.max(1, document.documentElement.scrollHeight - alto);
    const hero = this.puntos[0];
    const fin = this.puntos[this.puntos.length - 1];
    if (!hero || !fin) return;
    hero.posicion.copy(inicio);
    hero.mira.set(0, 0, 0);
    fin.posicion.copy(inicio);
    fin.mira.set(0, 0, 0);

    // Giro: de la salida (atrás) al hero (adelante), por un costado, con el radio y la altura de a poco.
    const salida = this.puntos[this.indice('salida')];
    const radioSalida = salida ? Math.hypot(salida.posicion.x, salida.posicion.z) : inicio.z;
    const alturaSalida = salida?.posicion.y ?? 0;
    const radioInicio = Math.hypot(inicio.x, inicio.z);
    const total = viaje.rodeo.puntos + 1;
    for (let paso = 1; paso <= viaje.rodeo.puntos; paso++) {
      const punto = this.puntos[this.indice(`rodeo${paso}`)];
      if (!punto) continue;
      const t = paso / total;
      // De atrás (π) a adelante (0) por el lado elegido.
      const angulo = viaje.rodeo.lado * Math.PI * (1 - t);
      const radio = radioSalida + (radioInicio - radioSalida) * suavizar(t);
      punto.posicion.set(Math.sin(angulo) * radio, alturaSalida + (inicio.y - alturaSalida) * t, Math.cos(angulo) * radio);
      punto.mira.set(0, 0, 0);
    }

    // Marcas de scroll. Las que el HTML no tiene, o que el scroll no alcanza, se reparten.
    const marcas = this.puntos.map(() => Number.NaN);
    marcas[0] = 0;
    marcas[marcas.length - 1] = maximo;
    viaje.puntos.forEach((punto) => {
      const [escena, borde, altura] = punto.en;
      const elemento = escenas[escena];
      if (!elemento) return;
      marcas[this.indice(punto.nombre)] = Math.min(maximo, scrollDeBorde(elemento, borde, altura, alto));
    });
    // Los puntos del giro se reparten entre la salida y el final.
    this.marcas = this.repartir(marcas);
    this.curva.updateArcLengths();
    this.curvaMira.updateArcLengths();
  }

  /** Completa las marcas que faltan y deja la lista creciente. */
  private repartir(marcas: number[]): number[] {
    const resultado = [...marcas];
    let anterior = 0;
    for (let indice = 1; indice < resultado.length; indice++) {
      const valor = resultado[indice];
      if (valor === undefined || Number.isNaN(valor)) {
        // Entre la anterior conocida y la próxima conocida, en partes iguales.
        let siguiente = indice + 1;
        while (siguiente < resultado.length && Number.isNaN(resultado[siguiente] ?? Number.NaN)) siguiente++;
        const hasta = resultado[siguiente] ?? anterior;
        const desde = resultado[indice - 1] ?? anterior;
        resultado[indice] = desde + (hasta - desde) / (siguiente - indice + 1);
      }
      // Siempre un poco más que la anterior: cada tramo dura algo.
      resultado[indice] = Math.max(resultado[indice] ?? 0, (resultado[indice - 1] ?? 0) + 1);
      anterior = resultado[indice] ?? anterior;
    }
    return resultado;
  }

  private indice(nombre: string): number {
    const indice = this.indices.get(nombre);
    if (indice === undefined) throw new Error(`El viaje no tiene el punto "${nombre}" (cubo.viaje)`);
    return indice;
  }

  /**
   * Del scroll (en píxeles) a la posición en la curva, en puntos: 2,5 es a mitad entre el
   * tercer y el cuarto punto. Frena en las paradas.
   */
  avance(scroll: number): number {
    const marcas = this.marcas;
    const ultimo = marcas.length - 1;
    if (scroll <= (marcas[0] ?? 0)) return 0;
    if (scroll >= (marcas[ultimo] ?? 0)) return ultimo;
    let tramo = 0;
    while (tramo < ultimo - 1 && scroll >= (marcas[tramo + 1] ?? 0)) tramo++;
    const desde = marcas[tramo] ?? 0;
    const hasta = marcas[tramo + 1] ?? desde + 1;
    const t = limitar((scroll - desde) / Math.max(1, hasta - desde));
    const frenaAlLlegar = this.puntos[tramo + 1]?.parada ?? false;
    const arrancaDeAPoco = this.puntos[tramo]?.parada ?? false;
    let curvado = t;
    if (frenaAlLlegar && arrancaDeAPoco) curvado = suavizar(t);
    else if (frenaAlLlegar) curvado = 1 - (1 - t) * (1 - t);
    else if (arrancaDeAPoco) curvado = t * t;
    return tramo + curvado;
  }

  /** Posición y mirada de la cámara para un avance. */
  camara(avance: number, posicion: Vector3, mira: Vector3): void {
    const t = avance / (this.puntos.length - 1);
    this.curva.getPoint(t, posicion);
    this.curvaMira.getPoint(t, mira);
  }

  /** Avance de una fase, de 0 a 1, con curva (o lineal). */
  private fase(nombre: NombreFase, avance: number, lineal = false): number {
    const [[desde, fraccionDesde], [hasta, fraccionHasta]] = viaje.fases[nombre];
    const inicio = this.indice(desde) + fraccionDesde;
    const fin = this.indice(hasta) + fraccionHasta;
    const t = limitar((avance - inicio) / Math.max(1e-6, fin - inicio));
    return lineal ? t : suavizar(t);
  }

  /**
   * Avance lineal de una fase medido en scroll y no en la curva: entre dos puntos que la cámara
   * comparte (S03 fija), la curva no avanza pero el scroll sí.
   */
  private faseScroll(nombre: NombreFase, scroll: number): number {
    const [[desde, fraccionDesde], [hasta, fraccionHasta]] = viaje.fases[nombre];
    const marca = (nombrePunto: string, fraccion: number): number => {
      const indice = this.indice(nombrePunto);
      const aca = this.marcas[indice] ?? 0;
      const siguiente = this.marcas[indice + 1] ?? aca;
      return aca + (siguiente - aca) * fraccion;
    };
    const inicio = marca(desde, fraccionDesde);
    const fin = marca(hasta, fraccionHasta);
    return limitar((scroll - inicio) / Math.max(1, fin - inicio));
  }

  /** Posición y mirada de la cámara en un punto del viaje. */
  punto(nombre: string, posicion: Vector3, mira: Vector3): void {
    const punto = this.puntos[this.indice(nombre)];
    if (!punto) return;
    posicion.copy(punto.posicion);
    mira.copy(punto.mira);
  }

  fases(avance: number, scroll: number, destino: FasesViaje): FasesViaje {
    const afuera = this.fase('afuera', avance);
    destino.alinear = this.fase('alinear', avance);
    destino.pasillo = this.fase('pasillo', avance) * (1 - this.fase('cierre', avance));
    destino.adentro = this.fase('adentro', avance) * (1 - afuera);
    destino.contacto = afuera;
    destino.pared = this.faseScroll('pared', scroll);
    destino.deja = suavizar(this.faseScroll('deja', scroll));
    return destino;
  }

  /**
   * Movimiento reducido: el plano fijo de la escena que se ve (cubo.viaje.quieto), como avance en
   * la curva. Pasa al siguiente cuando su marca está a `umbral` de pantalla.
   */
  plano(scroll: number): number {
    const umbral = viaje.quieto.umbral * window.innerHeight;
    let elegido = 0;
    for (const nombre of viaje.quieto.planos) {
      const indice = this.indice(nombre);
      if (scroll >= (this.marcas[indice] ?? 0) - umbral) elegido = indice;
    }
    return elegido;
  }

  /** El viaje en el hero: el cubo se puede arrastrar y reacciona al cursor. */
  enHero(avance: number): boolean {
    return this.fase('alinear', avance) < 0.02;
  }
}
