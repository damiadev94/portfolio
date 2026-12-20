/**
 * Universo: el fondo con profundidad, lejos del cubo. Valores en cubo.viaje.universo.
 * - Nebulosas: planos grandes y lejanos con nubes de ruido, tenues, mirando al cubo.
 * - Piezas lejanas: cuadrados redondeados, desenfocados como fuera de foco, que giran despacio.
 * - Polvo: puntos chicos que derivan despacio, también adentro del pasillo.
 * Todo sin niebla y dibujado antes que el piso y el cubo: el piso tapa lo que queda debajo del
 * horizonte y las piezas del cubo tapan lo de atrás. Está en la escena, no en el cubo: al moverse
 * la cámara, lo lejano se mueve menos (paralaje). Suma luz tenue sin pasar el umbral del bloom.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  Group,
  Mesh,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector3,
} from 'three';
import { cubo } from '../config/controles';
import { pedirRuido, soltarRuido } from './ruido';

const { universo } = cubo.viaje;
const VUELTA = Math.PI * 2;
const RADIANES = Math.PI / 180;
/** Las nubes quedan apenas arriba del horizonte: el piso tapa lo de abajo. */
const ELEVACION_NUBES: readonly [number, number] = [0.04, 0.32];
/** Las piezas y el polvo, entre estas alturas (unidades): debajo del piso no se verían. */
const ALTURA: readonly [number, number] = [-8, 40];
/** Amplitud de la deriva del polvo, en segundos de `deriva`. */
const SEGUNDOS_DERIVA = 6;
/** Orden de dibujo: antes que el piso (−1) y el cubo (0). */
const ORDEN_NUBES = -4;
const ORDEN_PIEZAS = -3;
const ORDEN_POLVO = -2;

const entre = ([desde, hasta]: readonly [number, number], t: number): number => desde + (hasta - desde) * t;

/** Siempre los mismos números: el universo no cambia de una visita a otra. */
function crearAzar(semilla: number): () => number {
  let estado = semilla >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VERTICES_NUBE = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENTOS_NUBE = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uAcento;
  uniform float uMezclaAcento;
  uniform float uTiempo;
  uniform float uIntensidad;
  uniform float uEscala;
  uniform float uContraste;
  uniform float uSemilla;
  uniform sampler2D uRuido;
  varying vec2 vUv;

  // Ruido de nubes precalculado (ruido.ts): una lectura en lugar de varias capas por píxel.
  float nube(vec2 p) {
    return texture2D(uRuido, p).r;
  }

  void main() {
    vec2 centro = vUv - 0.5;
    // Se apaga hacia el borde del plano: no se ve el cuadrado.
    float caida = smoothstep(1.0, 0.1, length(centro) * 2.0);
    caida *= caida;
    vec2 q = centro * uEscala * 0.25 + uSemilla;
    float primera = nube(q + vec2(uTiempo, -uTiempo * 0.7));
    float nubes = primera * 0.6 + nube(q * 1.9 - uTiempo * 0.5 + primera * 0.35) * 0.5;
    float brillo = caida * smoothstep(uContraste * 0.6, 1.0, nubes);
    // Dos grises fríos según el ruido, y apenas acento en lo más denso.
    float tono = nube(q * 0.5 + 0.37);
    vec3 color = mix(uColorA, uColorB, smoothstep(0.3, 0.7, tono));
    color = mix(color, uAcento, uMezclaAcento * smoothstep(0.55, 0.95, nubes));
    gl_FragColor = vec4(color * brillo * uIntensidad, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const VERTICES_PIEZA = /* glsl */ `
  attribute float aTamano;
  attribute float aDesenfoque;
  attribute float aGiro;
  attribute vec3 aColor;
  uniform float uEscala;
  uniform float uTiempo;
  varying float vDesenfoque;
  varying float vAngulo;
  varying vec3 vColor;
  void main() {
    vec4 enCamara = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * enCamara;
    gl_PointSize = aTamano * uEscala / max(0.1, -enCamara.z);
    vDesenfoque = aDesenfoque;
    vAngulo = aGiro + uTiempo * (fract(aGiro * 7.13) - 0.5) * 2.0;
    vColor = aColor;
  }
`;

const FRAGMENTOS_PIEZA = /* glsl */ `
  uniform float uIntensidad;
  varying float vDesenfoque;
  varying float vAngulo;
  varying vec3 vColor;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float c = cos(vAngulo);
    float s = sin(vAngulo);
    p = mat2(c, -s, s, c) * p;
    // Cuadrado redondeado: entra entero en el punto aunque gire.
    float radio = 0.18;
    vec2 d = abs(p) - vec2(0.6 - radio);
    float borde = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radio;
    float alfa = 1.0 - smoothstep(-vDesenfoque * 0.5, vDesenfoque * 0.5, borde);
    if (alfa < 0.004) discard;
    // Más clara arriba: la luz viene de arriba, como en el cubo.
    float luz = 0.75 + 0.35 * (0.5 - 0.5 * (gl_PointCoord.y * 2.0 - 1.0));
    gl_FragColor = vec4(vColor * luz * uIntensidad, alfa);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const VERTICES_POLVO = /* glsl */ `
  attribute float aTamano;
  attribute float aFase;
  uniform float uTiempo;
  uniform float uDeriva;
  uniform float uPixeles;
  varying float vCerca;
  void main() {
    vec3 deriva = vec3(
      sin(uTiempo * 0.31 + aFase),
      sin(uTiempo * 0.23 + aFase * 1.3),
      cos(uTiempo * 0.27 + aFase * 0.7)
    ) * uDeriva;
    vec4 enCamara = modelViewMatrix * vec4(position + deriva, 1.0);
    gl_Position = projectionMatrix * enCamara;
    float distancia = max(0.1, -enCamara.z);
    gl_PointSize = max(1.0, aTamano * uPixeles * 10.0 / distancia);
    // Pegado a la cámara se apaga: no pasa un punto grande por delante.
    vCerca = smoothstep(0.8, 3.0, distancia);
  }
`;

const FRAGMENTOS_POLVO = /* glsl */ `
  uniform float uIntensidad;
  varying float vCerca;
  void main() {
    float alfa = smoothstep(1.0, 0.15, length(gl_PointCoord * 2.0 - 1.0));
    gl_FragColor = vec4(vec3(0.78, 0.86, 0.84) * alfa * vCerca * uIntensidad, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class Universo {
  readonly grupo = new Group();

  private readonly nubes: ShaderMaterial[] = [];
  private readonly ruido = pedirRuido();
  private readonly geometriaNube = new PlaneGeometry(1, 1);
  private readonly geometriaPiezas = new BufferGeometry();
  private readonly materialPiezas: ShaderMaterial;
  private readonly geometriaPolvo = new BufferGeometry();
  private readonly materialPolvo: ShaderMaterial;

  constructor(esComputadora: boolean) {
    const azar = crearAzar(20261220);
    this.armarNubes(azar);
    this.materialPiezas = this.armarPiezas(azar, esComputadora);
    this.materialPolvo = this.armarPolvo(azar, esComputadora);
  }

  /** Alrededor del cubo, repartidas en círculo, apenas arriba del horizonte y mirando al centro. */
  private armarNubes(azar: () => number): void {
    const { nebulosas } = universo;
    const [colorA = '#3d5350', colorB = '#2a3c46', acento = '#36dcc0'] = nebulosas.colores;
    const centro = new Vector3();
    for (let indice = 0; indice < nebulosas.cantidad; indice++) {
      // La primera queda justo detrás del cubo, a la altura del pasillo: es lo que se ve al final.
      const primera = indice === 0;
      const angulo = Math.PI + (indice / Math.max(1, nebulosas.cantidad)) * VUELTA + (primera ? 0 : (azar() - 0.5) * 0.4);
      const elevacion = primera ? ELEVACION_NUBES[0] : entre(ELEVACION_NUBES, azar());
      const distancia = primera ? nebulosas.distancia[0] : entre(nebulosas.distancia, azar());
      const material = new ShaderMaterial({
        vertexShader: VERTICES_NUBE,
        fragmentShader: FRAGMENTOS_NUBE,
        uniforms: {
          uColorA: { value: new Color(colorA) },
          uColorB: { value: new Color(colorB) },
          uAcento: { value: new Color(acento) },
          uMezclaAcento: { value: nebulosas.acento * azar() * 2 },
          uTiempo: { value: 0 },
          uIntensidad: { value: 0 },
          uEscala: { value: nebulosas.escala * (0.8 + azar() * 0.4) },
          uContraste: { value: nebulosas.contraste },
          uSemilla: { value: azar() },
          uRuido: { value: this.ruido },
        },
        // Sin `transparent`: queda con lo opaco y se dibuja antes que el piso, que la tapa abajo.
        blending: AdditiveBlending,
        depthWrite: false,
      });
      const plano = new Mesh(this.geometriaNube, material);
      plano.position.set(
        Math.sin(angulo) * Math.cos(elevacion) * distancia,
        Math.sin(elevacion) * distancia,
        Math.cos(angulo) * Math.cos(elevacion) * distancia,
      );
      plano.lookAt(centro);
      plano.rotateZ(azar() * VUELTA);
      plano.scale.setScalar(primera ? nebulosas.tamano[1] : entre(nebulosas.tamano, azar()));
      plano.renderOrder = ORDEN_NUBES;
      plano.frustumCulled = false;
      this.nubes.push(material);
      this.grupo.add(plano);
    }
  }

  /** Puntos al azar en una cáscara alrededor del centro, entre dos distancias y dos alturas. */
  private ubicar(azar: () => number, [cerca, lejos]: readonly [number, number], destino: Vector3): number {
    const t = azar();
    const distancia = entre([cerca, lejos], Math.sqrt(t));
    const angulo = azar() * VUELTA;
    const altura = Math.max(ALTURA[0], Math.min(ALTURA[1], (azar() * 2 - 1) * distancia * 0.6));
    const horizontal = Math.sqrt(Math.max(0, distancia * distancia - altura * altura));
    destino.set(Math.sin(angulo) * horizontal, altura, Math.cos(angulo) * horizontal);
    return (distancia - cerca) / Math.max(1e-6, lejos - cerca);
  }

  private armarPiezas(azar: () => number, esComputadora: boolean): ShaderMaterial {
    const { piezas } = universo;
    const cantidad = esComputadora ? piezas.cantidad.computadora : piezas.cantidad.celular;
    const posiciones = new Float32Array(cantidad * 3);
    const tamanos = new Float32Array(cantidad);
    const desenfoques = new Float32Array(cantidad);
    const giros = new Float32Array(cantidad);
    const colores = new Float32Array(cantidad * 3);
    const punto = new Vector3();
    const gris = new Color();
    const acento = new Color(cubo.nucleo.color);
    for (let indice = 0; indice < cantidad; indice++) {
      const lejania = this.ubicar(azar, piezas.distancia, punto);
      posiciones.set([punto.x, punto.y, punto.z], indice * 3);
      tamanos[indice] = entre(piezas.tamano, azar());
      // Fuera de foco: más borrosas cuanto más lejos del cubo, que es lo enfocado.
      desenfoques[indice] = entre(piezas.desenfoque, lejania);
      giros[indice] = azar() * VUELTA;
      const brillo = entre(piezas.brillo, azar()) * (1 - lejania * 0.4);
      gris.setRGB(brillo, brillo * 1.06, brillo * 1.05);
      if (azar() < piezas.acento) gris.lerp(acento.clone().multiplyScalar(brillo * 2.2), 0.6);
      colores.set([gris.r, gris.g, gris.b], indice * 3);
    }
    this.geometriaPiezas.setAttribute('position', new BufferAttribute(posiciones, 3));
    this.geometriaPiezas.setAttribute('aTamano', new BufferAttribute(tamanos, 1));
    this.geometriaPiezas.setAttribute('aDesenfoque', new BufferAttribute(desenfoques, 1));
    this.geometriaPiezas.setAttribute('aGiro', new BufferAttribute(giros, 1));
    this.geometriaPiezas.setAttribute('aColor', new BufferAttribute(colores, 3));
    const material = new ShaderMaterial({
      vertexShader: VERTICES_PIEZA,
      fragmentShader: FRAGMENTOS_PIEZA,
      uniforms: {
        uEscala: { value: 1 },
        uTiempo: { value: 0 },
        uIntensidad: { value: 1 },
      },
      // Mezcla normal pero con lo opaco: se dibuja antes que el piso y el cubo.
      blending: CustomBlending,
      blendSrc: SrcAlphaFactor,
      blendDst: OneMinusSrcAlphaFactor,
      depthWrite: false,
    });
    const puntos = new Points(this.geometriaPiezas, material);
    puntos.renderOrder = ORDEN_PIEZAS;
    puntos.frustumCulled = false;
    this.grupo.add(puntos);
    return material;
  }

  private armarPolvo(azar: () => number, esComputadora: boolean): ShaderMaterial {
    const { polvo } = universo;
    const cantidad = esComputadora ? polvo.cantidad.computadora : polvo.cantidad.celular;
    const posiciones = new Float32Array(cantidad * 3);
    const tamanos = new Float32Array(cantidad);
    const fases = new Float32Array(cantidad);
    const punto = new Vector3();
    for (let indice = 0; indice < cantidad; indice++) {
      this.ubicar(azar, polvo.distancia, punto);
      posiciones.set([punto.x, punto.y, punto.z], indice * 3);
      tamanos[indice] = entre(polvo.tamano, azar());
      fases[indice] = azar() * VUELTA;
    }
    this.geometriaPolvo.setAttribute('position', new BufferAttribute(posiciones, 3));
    this.geometriaPolvo.setAttribute('aTamano', new BufferAttribute(tamanos, 1));
    this.geometriaPolvo.setAttribute('aFase', new BufferAttribute(fases, 1));
    const material = new ShaderMaterial({
      vertexShader: VERTICES_POLVO,
      fragmentShader: FRAGMENTOS_POLVO,
      uniforms: {
        uTiempo: { value: 0 },
        uDeriva: { value: polvo.deriva * SEGUNDOS_DERIVA },
        uPixeles: { value: 1 },
        uIntensidad: { value: polvo.brillo },
      },
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const puntos = new Points(this.geometriaPolvo, material);
    puntos.renderOrder = ORDEN_POLVO;
    puntos.frustumCulled = false;
    this.grupo.add(puntos);
    return material;
  }

  /**
   * @param segundos tiempo de la respiración: quieto, el universo también.
   * @param visible de 0 a 1: adentro del cubo baja (`universo.adentro`).
   * @param escalaPuntos píxeles que ocupa una unidad a distancia 1 (Escena.escalaPuntos).
   * @param pixeles píxeles del dispositivo por píxel CSS.
   */
  actualizar(segundos: number, visible: number, escalaPuntos: number, pixeles: number): void {
    const { nebulosas, piezas } = universo;
    for (const [indice, material] of this.nubes.entries()) {
      const { uniforms } = material;
      if (uniforms.uTiempo) uniforms.uTiempo.value = segundos * nebulosas.velocidad * (1 + indice * 0.2);
      if (uniforms.uIntensidad) uniforms.uIntensidad.value = nebulosas.intensidad * visible;
    }
    const uniformesPiezas = this.materialPiezas.uniforms;
    if (uniformesPiezas.uEscala) uniformesPiezas.uEscala.value = escalaPuntos;
    if (uniformesPiezas.uTiempo) uniformesPiezas.uTiempo.value = segundos * piezas.giro * RADIANES;
    if (uniformesPiezas.uIntensidad) uniformesPiezas.uIntensidad.value = visible;
    const uniformesPolvo = this.materialPolvo.uniforms;
    if (uniformesPolvo.uTiempo) uniformesPolvo.uTiempo.value = segundos;
    if (uniformesPolvo.uPixeles) uniformesPolvo.uPixeles.value = pixeles;
    if (uniformesPolvo.uIntensidad) uniformesPolvo.uIntensidad.value = universo.polvo.brillo * visible;
  }

  soltar(): void {
    for (const material of this.nubes) material.dispose();
    soltarRuido();
    this.geometriaNube.dispose();
    this.geometriaPiezas.dispose();
    this.materialPiezas.dispose();
    this.geometriaPolvo.dispose();
    this.materialPolvo.dispose();
  }
}
