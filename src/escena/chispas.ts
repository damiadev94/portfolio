/**
 * Chispas: puntos de luz que flotan y suben despacio adentro del cubo.
 * Apagadas sin cursor; con el cursor encima del cubo armado se encienden y se ven por el cráter.
 * Las piezas las tapan (prueba de profundidad): solo se ven por donde el cubo está abierto.
 * Un solo color, el acento, con el centro de cada punto casi blanco. Todo el movimiento va en
 * el shader: por cuadro solo cambian tres números.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial } from 'three';
import { cubo } from '../config/controles';

const { chispas, nebulosa } = cubo;

const VERTICES = /* glsl */ `
  attribute float aAzar;
  uniform float uTiempo;
  uniform float uRadio;
  uniform float uSubida;
  uniform float uVaiven;
  uniform float uTamano;
  uniform float uEscalaPuntos;
  varying float vVida;

  void main() {
    vec3 p = position;
    // Sube y vuelve a empezar abajo. vVida apaga la punta de arriba y la de abajo.
    float alto = uRadio * 2.0;
    float y = mod(p.y + uRadio + uTiempo * uSubida * (0.6 + aAzar * 0.8), alto) - uRadio;
    vVida = sin(((y + uRadio) / alto) * 3.14159265);
    p.y = y;
    p.x += sin(uTiempo * 0.7 + aAzar * 12.0) * uVaiven;
    p.z += cos(uTiempo * 0.5 + aAzar * 9.0) * uVaiven;
    // Fuera de la esfera se apagan: el volumen es redondo, no un cilindro.
    vVida *= 1.0 - smoothstep(uRadio * 0.8, uRadio, length(p));
    vec4 enVista = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * enVista;
    gl_PointSize = uTamano * (0.6 + aAzar * 0.8) * uEscalaPuntos / -enVista.z;
  }
`;

const FRAGMENTOS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uBlanco;
  uniform float uIntensidad;
  varying float vVida;

  void main() {
    float distancia = length(gl_PointCoord - 0.5) * 2.0;
    float halo = 1.0 - smoothstep(0.0, 1.0, distancia);
    halo *= halo;
    float centro = 1.0 - smoothstep(0.0, 0.35, distancia);
    vec3 color = mix(uColor * halo, vec3(1.0), uBlanco * centro);
    gl_FragColor = vec4(color * uIntensidad * vVida, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Chispas {
  readonly puntos: Points;

  private readonly geometria = new BufferGeometry();
  private readonly material: ShaderMaterial;

  constructor() {
    const cantidad = chispas.cantidad;
    const posiciones = new Float32Array(cantidad * 3);
    const azares = new Float32Array(cantidad);
    for (let indice = 0; indice < cantidad; indice++) {
      // Repartidas parejo dentro de la esfera.
      const radio = chispas.radio * Math.cbrt(Math.random());
      const angulo = Math.random() * Math.PI * 2;
      const altura = Math.random() * 2 - 1;
      const anillo = Math.sqrt(1 - altura * altura);
      posiciones[indice * 3] = radio * anillo * Math.cos(angulo);
      posiciones[indice * 3 + 1] = radio * altura;
      posiciones[indice * 3 + 2] = radio * anillo * Math.sin(angulo);
      azares[indice] = Math.random();
    }
    this.geometria.setAttribute('position', new BufferAttribute(posiciones, 3));
    this.geometria.setAttribute('aAzar', new BufferAttribute(azares, 1));

    this.material = new ShaderMaterial({
      vertexShader: VERTICES,
      fragmentShader: FRAGMENTOS,
      uniforms: {
        uColor: { value: new Color(nebulosa.color) },
        uTiempo: { value: 0 },
        uRadio: { value: chispas.radio },
        uSubida: { value: chispas.subida },
        uVaiven: { value: chispas.vaiven },
        uTamano: { value: chispas.tamano },
        uEscalaPuntos: { value: 1 },
        uBlanco: { value: chispas.blanco },
        uIntensidad: { value: 0 },
      },
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
    });
    this.puntos = new Points(this.geometria, this.material);
    // Después de la nebulosa, antes de la miniatura.
    this.puntos.renderOrder = 6;
    this.puntos.visible = false;
  }

  /**
   * @param segundos tiempo de la respiración: quieto, quietas.
   * @param cursor de 0 a 1: el cursor sobre el cubo armado.
   * @param escalaPuntos de la escena, para que el tamaño vaya en unidades.
   */
  actualizar(segundos: number, cursor: number, escalaPuntos: number): void {
    const { uniforms } = this.material;
    if (uniforms.uTiempo) uniforms.uTiempo.value = segundos;
    if (uniforms.uIntensidad) uniforms.uIntensidad.value = chispas.intensidad * cursor;
    if (uniforms.uEscalaPuntos) uniforms.uEscalaPuntos.value = escalaPuntos;
    this.puntos.visible = cursor > 0.001;
  }

  soltar(): void {
    this.material.dispose();
    this.geometria.dispose();
  }
}
