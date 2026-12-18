/**
 * Grilla blanca del fondo, revelada en un círculo alrededor del cursor.
 * Es un plano que cubre la pantalla, dibujado en la profundidad máxima: solo pasa donde no hay
 * nada más cerca (fondo y piso, que no escribe profundidad). El cubo y la miniatura la tapan.
 * Todo en píxeles de pantalla: la grilla queda fija mientras la página se mueve.
 * Solo con mouse; quieto se apaga.
 */
import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { escena } from '../config/controles';

const { grilla } = escena;

const VERTICES = /* glsl */ `
  void main() {
    // Cubre la pantalla, en el fondo de todo (casi profundidad 1, sin que la recorte el plano lejano).
    gl_Position = vec4(position.xy, 0.99999, 1.0);
  }
`;

const FRAGMENTOS = /* glsl */ `
  uniform vec2 uCursor;
  uniform float uPixeles;
  uniform float uCelda;
  uniform float uGrosor;
  uniform float uRadio;
  uniform float uBorde;
  uniform float uOpacidad;

  void main() {
    // Píxeles CSS desde arriba a la izquierda, como el cursor.
    vec2 punto = gl_FragCoord.xy / uPixeles;
    vec2 enCelda = mod(punto, uCelda);
    vec2 aLinea = min(enCelda, uCelda - enCelda);
    float distancia = min(aLinea.x, aLinea.y);
    // Línea con medio píxel de antialias a cada lado.
    float mitad = uGrosor * 0.5;
    float linea = 1.0 - smoothstep(mitad - 0.5 / uPixeles, mitad + 0.5 / uPixeles, distancia);
    float alCursor = length(punto - uCursor);
    float circulo = 1.0 - smoothstep(uRadio * (1.0 - uBorde), uRadio, alCursor);
    float valor = linea * circulo * uOpacidad;
    gl_FragColor = vec4(vec3(valor), 1.0);
    #include <colorspace_fragment>
  }
`;

export class Grilla {
  readonly malla: Mesh;

  private readonly geometria = new PlaneGeometry(2, 2);
  private readonly material: ShaderMaterial;
  private readonly cursor = new Vector2();
  private readonly objetivo = new Vector2();
  private visible = 0;
  private visibleObjetivo = 0;
  private sobreCubo = 0;
  private sobreCuboObjetivo = 0;
  private alto = 1;

  constructor() {
    this.material = new ShaderMaterial({
      vertexShader: VERTICES,
      fragmentShader: FRAGMENTOS,
      uniforms: {
        uCursor: { value: this.cursor },
        uPixeles: { value: 1 },
        uCelda: { value: grilla.celda },
        uGrosor: { value: grilla.grosor },
        uRadio: { value: grilla.radio },
        uBorde: { value: grilla.borde },
        uOpacidad: { value: 0 },
      },
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      // Profundidad 1 contra lo dibujado: pasa solo donde no hay nada.
      depthTest: true,
      toneMapped: false,
    });
    this.malla = new Mesh(this.geometria, this.material);
    // Antes que la nebulosa y la miniatura; nunca la recorta la cámara.
    this.malla.renderOrder = 1;
    this.malla.frustumCulled = false;
    this.malla.visible = false;
  }

  /** Tamaño del canvas en píxeles CSS y la proporción de píxeles del renderer. */
  encuadrar(alto: number, pixeles: number): void {
    this.alto = alto;
    const uniforme = this.material.uniforms.uPixeles;
    if (uniforme) uniforme.value = pixeles;
  }

  /** Posición del cursor en píxeles CSS del canvas. La primera vez salta, después lo sigue. */
  apuntar(x: number, y: number): void {
    // gl_FragCoord cuenta desde abajo.
    this.objetivo.set(x, this.alto - y);
    if (this.visible === 0) this.cursor.copy(this.objetivo);
  }

  /** Si el cursor está en la ventana (y la grilla tiene que verse). */
  mostrar(valor: boolean): void {
    this.visibleObjetivo = valor ? 1 : 0;
  }

  /** De 0 a 1: el cursor sobre el cubo armado la atenúa. */
  atenuar(valor: number): void {
    this.sobreCuboObjetivo = valor;
  }

  /** Avanza el seguimiento y los fundidos. Devuelve true mientras algo cambia. */
  avanzar(dtMs: number, pasos: number): boolean {
    const seguir = Math.min(1, grilla.seguimiento * pasos);
    this.cursor.lerp(this.objetivo, seguir);
    const fundir = 1 - Math.exp(-dtMs / (grilla.fundido * 1000));
    this.visible += (this.visibleObjetivo - this.visible) * fundir;
    this.sobreCubo += (this.sobreCuboObjetivo - this.sobreCubo) * fundir;
    if (Math.abs(this.visibleObjetivo - this.visible) < 0.002) this.visible = this.visibleObjetivo;

    // Entra y sale con curva suave (smoothstep), no lineal.
    const fundido = this.visible * this.visible * (3 - 2 * this.visible);
    const atenuado = 1 - this.sobreCubo * (1 - grilla.sobreCubo);
    const uniforme = this.material.uniforms.uOpacidad;
    if (uniforme) uniforme.value = grilla.opacidad * fundido * atenuado;
    this.malla.visible = this.visible > 0;

    const lejos = this.cursor.distanceToSquared(this.objetivo) > 0.25;
    const fundiendo =
      this.visible !== this.visibleObjetivo || Math.abs(this.sobreCuboObjetivo - this.sobreCubo) > 0.002;
    return this.malla.visible && (lejos || fundiendo);
  }

  soltar(): void {
    this.material.dispose();
    this.geometria.dispose();
  }
}
