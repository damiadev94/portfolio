/**
 * Efectos sobre la imagen dibujada: bloom, viñeta y grano.
 * Orden: escena → bloom (en HDR, antes del mapeo de tono) → tono y sRGB → viñeta y grano.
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
import { escena as controlesEscena } from '../config/controles';

const { post, render } = controlesEscena;

/** Muestras de antialias del render target: el del canvas no sirve al dibujar en una textura. */
const MUESTRAS_ANTIALIAS = 4;

const vinetaYGrano = {
  uniforms: {
    tDiffuse: { value: null },
    uOffset: { value: post.vineta.offset },
    uDarkness: { value: post.vineta.darkness },
    uGrano: { value: post.grano.opacity },
    uTiempo: { value: 0 },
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
    varying vec2 vUv;

    float azar(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      // Viñeta: se mezcla hacia oscuro con la distancia al centro.
      vec2 desde = (vUv - 0.5) * uOffset;
      color.rgb = mix(color.rgb, vec3(1.0 - uDarkness), dot(desde, desde));
      // Grano centrado en cero: no aclara ni oscurece el promedio.
      float ruido = azar(gl_FragCoord.xy + fract(uTiempo) * 97.0) - 0.5;
      color.rgb += ruido * uGrano;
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
    this.compositor.addPass(this.terminacion);
  }

  /** Tamaño en píxeles CSS; toma la densidad de píxeles del renderer. */
  ajustar(ancho: number, alto: number, pixeles: number): void {
    this.compositor.setPixelRatio(pixeles);
    this.compositor.setSize(ancho, alto);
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
    this.compositor.dispose();
  }
}
