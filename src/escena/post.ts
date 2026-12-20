/**
 * Efectos sobre la imagen dibujada: bloom, humo detrás del texto, viñeta y grano.
 * Orden: escena → bloom (en HDR, antes del mapeo de tono) → tono y sRGB → humo, viñeta y grano.
 * El humo oscurece la columna del texto con un borde de nube (cubo.viaje.humo): va en la misma
 * pasada que la viñeta, sin otra pasada de pantalla completa.
 */
import {
  HalfFloatType,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { cubo, escena as controlesEscena } from '../config/controles';
import { pedirRuido, soltarRuido } from './ruido';

const { post, render } = controlesEscena;
const { humo } = cubo.viaje;

/** Muestras de antialias del render target: el del canvas no sirve al dibujar en una textura. */
const MUESTRAS_ANTIALIAS = 4;

const vinetaYGrano = {
  uniforms: {
    tDiffuse: { value: null },
    uOffset: { value: post.vineta.offset },
    uDarkness: { value: post.vineta.darkness },
    uGrano: { value: post.grano.opacity },
    uTiempo: { value: 0 },
    uHumo: { value: 0 },
    uHumoTiempo: { value: 0 },
    // De la posición en la pantalla (x, y de 0 a 1, y hacia arriba) a la distancia al borde del texto.
    uHumoEje: { value: [1, 0, 0] },
    uHumoBorde: { value: 0.5 },
    uHumoSuave: { value: humo.suave },
    uHumoOndas: { value: humo.ondas },
    uHumoEscala: { value: humo.escala },
    uHumoTextura: { value: humo.textura },
    uAspecto: { value: 1 },
    uRuido: { value: null },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uOffset;
    uniform float uDarkness;
    uniform float uGrano;
    uniform float uTiempo;
    uniform float uHumo;
    uniform float uHumoTiempo;
    uniform vec3 uHumoEje;
    uniform float uHumoBorde;
    uniform float uHumoSuave;
    uniform float uHumoOndas;
    uniform float uHumoEscala;
    uniform float uHumoTextura;
    uniform float uAspecto;
    uniform sampler2D uRuido;
    varying vec2 vUv;

    float azar(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    // Ruido de nubes precalculado (ruido.ts): una lectura en lugar de varias capas por píxel.
    float volutas(vec2 p) {
      return texture2D(uRuido, p * 0.25).r;
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      // Humo detrás del texto: oscuro, con el borde ondulado por el ruido y algo de textura adentro.
      if (uHumo > 0.0) {
        vec2 q = vec2(vUv.x * uAspecto, vUv.y) * uHumoEscala;
        float nube = volutas(q + vec2(uHumoTiempo, -uHumoTiempo * 0.6) + volutas(q * 0.7 - uHumoTiempo));
        float lugar = dot(vec3(vUv, 1.0), uHumoEje) + (nube - 0.5) * 2.0 * uHumoOndas;
        float dentro = 1.0 - smoothstep(uHumoBorde - uHumoSuave, uHumoBorde + uHumoSuave, lugar);
        float espesor = 1.0 - uHumoTextura * (1.0 - nube);
        color.rgb *= 1.0 - uHumo * dentro * espesor;
      }
      // Viñeta: se mezcla hacia oscuro con la distancia al centro.
      vec2 desde = (vUv - 0.5) * uOffset;
      color.rgb = mix(color.rgb, vec3(1.0 - uDarkness), dot(desde, desde));
      // Grano centrado en cero: no aclara ni oscurece el promedio.
      float grano = azar(gl_FragCoord.xy + fract(uTiempo) * 97.0) - 0.5;
      color.rgb += grano * uGrano;
      gl_FragColor = vec4(max(color.rgb, 0.0), color.a);
    }
  `,
};

export class Post {
  private readonly compositor: EffectComposer;
  private readonly bloom: UnrealBloomPass | null;
  private readonly terminacion: ShaderPass;

  constructor(renderer: WebGLRenderer, escena: Scene, camara: Camera, esComputadora: boolean) {
    const destino = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      samples: render.antialias ? MUESTRAS_ANTIALIAS : 0,
    });
    this.compositor = new EffectComposer(renderer, destino);
    this.compositor.addPass(new RenderPass(escena, camara));

    const conBloom = post.bloom.intensity > 0 && (esComputadora || post.bloom.celular);
    this.bloom = conBloom
      ? new UnrealBloomPass(
          new Vector2(1, 1),
          post.bloom.intensity,
          post.bloom.radius,
          post.bloom.luminanceThreshold,
        )
      : null;
    if (this.bloom) this.compositor.addPass(this.bloom);

    this.compositor.addPass(new OutputPass());
    this.terminacion = new ShaderPass(vinetaYGrano);
    const ruido = this.terminacion.uniforms['uRuido'];
    if (ruido) ruido.value = pedirRuido();
    this.compositor.addPass(this.terminacion);
  }

  /** Tamaño en píxeles CSS; toma la densidad de píxeles del renderer. */
  ajustar(ancho: number, alto: number, pixeles: number): void {
    this.compositor.setPixelRatio(pixeles);
    this.compositor.setSize(ancho, alto);
  }

  /**
   * Humo detrás del texto. `intensidad` de 0 a 1; `segundos` lo mueve (quieto, no cambia).
   * En computadora el texto está a la izquierda; en el celular, abajo.
   */
  fijarHumo(intensidad: number, segundos: number, esComputadora: boolean, aspecto: number): void {
    const uniformes = this.terminacion.uniforms;
    const fijar = (nombre: string, valor: unknown): void => {
      const uniforme = uniformes[nombre];
      if (uniforme) uniforme.value = valor;
    };
    fijar('uHumo', intensidad);
    fijar('uHumoTiempo', segundos * humo.velocidad);
    // Distancia desde el borde del texto: desde la izquierda en computadora, desde abajo en el celular.
    fijar('uHumoEje', esComputadora ? [1, 0, 0] : [0, 1, 0]);
    fijar('uHumoBorde', esComputadora ? humo.borde.computadora : humo.borde.celular);
    fijar('uAspecto', aspecto);
  }

  /** `segundos` mueve el grano. Con el mismo valor, el grano queda quieto. */
  dibujar(segundos: number): void {
    const uniforme = this.terminacion.uniforms['uTiempo'];
    if (uniforme) uniforme.value = segundos;
    this.compositor.render();
  }

  soltar(): void {
    this.bloom?.dispose();
    this.terminacion.dispose();
    soltarRuido();
    this.compositor.dispose();
  }
}
