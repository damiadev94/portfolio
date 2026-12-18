/**
 * Nebulosa: un brillo del acento adentro del cubo.
 * Armado se insinúa entre las piezas; al abrirse queda al descubierto, detrás de la miniatura.
 * Son unos pocos planos de frente a la cámara con nubes de ruido. Suman luz: no tapan nada.
 * Un solo color: lo más brillante se aclara hacia blanco, como una luz fluorescente. Sin posproceso.
 * Con el cursor sobre el cubo armado se enciende más: se ve por el cráter.
 */
import {
  AdditiveBlending,
  Color,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Quaternion,
} from 'three';
import { cubo } from '../config/controles';

const { nebulosa } = cubo;
const VUELTA = Math.PI * 2;

const VERTICES = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENTOS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTiempo;
  uniform float uIntensidad;
  uniform float uEscala;
  uniform float uContraste;
  uniform float uSemilla;
  uniform float uBlanco;
  varying vec2 vUv;

  float azar(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float ruido(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(azar(i), azar(i + vec2(1.0, 0.0)), u.x),
      mix(azar(i + vec2(0.0, 1.0)), azar(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float capas(vec2 p) {
    float valor = 0.0;
    float peso = 0.5;
    for (int i = 0; i < 5; i++) {
      valor += peso * ruido(p);
      p = p * 2.03 + vec2(1.7, 9.2);
      peso *= 0.5;
    }
    return valor;
  }

  void main() {
    vec2 centro = vUv - 0.5;
    float radio = length(centro) * 2.0;
    // Se apaga hacia el borde del plano: no se ve el cuadrado.
    float caida = smoothstep(1.0, 0.0, radio);
    caida *= caida;
    vec2 q = centro * uEscala + uSemilla;
    float nubes = capas(q + vec2(uTiempo, -uTiempo * 0.7) + capas(q * 1.7 - uTiempo * 0.5));
    float brillo = caida * smoothstep(uContraste * 0.6, 1.0, nubes);
    vec3 color = mix(uColor, vec3(1.0), uBlanco * smoothstep(0.45, 1.0, brillo));
    gl_FragColor = vec4(color * brillo * uIntensidad, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class Nebulosa {
  readonly grupo = new Group();

  private readonly geometria = new PlaneGeometry(1, 1);
  private readonly materiales: ShaderMaterial[] = [];
  private readonly planos: Mesh[] = [];
  private readonly giros: number[] = [];

  constructor() {
    const color = new Color(nebulosa.color);
    for (let capa = 0; capa < nebulosa.capas; capa++) {
      const material = new ShaderMaterial({
        vertexShader: VERTICES,
        fragmentShader: FRAGMENTOS,
        uniforms: {
          uColor: { value: color },
          uTiempo: { value: 0 },
          uIntensidad: { value: 0 },
          uEscala: { value: nebulosa.escalaRuido * (1 + capa * 0.35) },
          uContraste: { value: nebulosa.contraste },
          uSemilla: { value: capa * 17.3 },
          uBlanco: { value: nebulosa.blanco },
        },
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        // Las piezas de adelante la tapan: armado, se ve solo entre las rendijas.
        depthTest: true,
      });
      const plano = new Mesh(this.geometria, material);
      plano.renderOrder = 5;
      this.materiales.push(material);
      this.planos.push(plano);
      this.giros.push((capa / nebulosa.capas) * VUELTA);
      this.grupo.add(plano);
    }
  }

  /**
   * @param segundos tiempo de la respiración: quieto, la nebulosa también.
   * @param apertura de 0 a 1.
   * @param conMiniatura de 0 a 1: abierta en S03. Ahí brilla del todo, detrás de la miniatura.
   *   En S02 queda tenue, porque está detrás del texto.
   * @param mirada orientación de la cámara, para que cada plano quede de frente.
   * @param extra intensidad que se suma: el cursor sobre el cubo armado y la llegada a S05.
   */
  actualizar(
    segundos: number,
    apertura: number,
    conMiniatura: number,
    mirada: Quaternion,
    extra: number,
  ): void {
    const conTexto =
      nebulosa.intensidad + (nebulosa.intensidadTexto - nebulosa.intensidad) * apertura;
    const intensidad =
      conTexto + (nebulosa.intensidadAbierta - conTexto) * conMiniatura + extra;
    const tamano = nebulosa.tamano + (nebulosa.tamanoAbierto - nebulosa.tamano) * apertura;
    const tiempo = segundos * nebulosa.velocidad;
    for (let capa = 0; capa < this.planos.length; capa++) {
      const plano = this.planos[capa];
      const material = this.materiales[capa];
      if (!plano || !material) continue;
      const uniformes = material.uniforms;
      if (uniformes.uTiempo) uniformes.uTiempo.value = tiempo * (1 + capa * 0.3);
      if (uniformes.uIntensidad) uniformes.uIntensidad.value = intensidad / this.planos.length;
      plano.quaternion.copy(mirada);
      // Cada capa gira despacio sobre sí misma, en sentidos distintos.
      plano.rotateZ((this.giros[capa] ?? 0) + tiempo * (capa % 2 === 0 ? 1 : -1));
      plano.scale.setScalar(tamano * (1 - capa * 0.12));
    }
  }

  soltar(): void {
    for (const material of this.materiales) material.dispose();
    this.geometria.dispose();
  }
}
