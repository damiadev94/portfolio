/**
 * Controles: todos los valores que se ajustan a ojo (3D, animación e interfaz).
 * Es el único lugar donde viven. Cambiá un número acá y llega a todo el sitio.
 * Nombres y rangos: docs/CONTROLES.md · Valores aprobados: docs/DESIGN-SPEC.md.
 * Los colores de interfaz y la tipografía están en src/styles/tokens.css.
 */

// ─── Cubo ───────────────────────────────────────────────────────────────────

export const cubo = {
  piezas: {
    cantidad: {
      computadora: 13, // 5–17 · piezas por lado (13 = 2197 piezas). Menos si no llega a 60 cuadros
      celular: 9, // 5–13 · piezas por lado (9 = 729 piezas). Menos si no llega a 30 cuadros
    },
    lado: 2.4, // 1–4 · unidades de escena entre las piezas de las puntas
    tamano: 0.78, // 0,3–1 · fracción del espacio de cada pieza. 1 = se tocan
    bisel: 0.14, // 0–0,5 · fracción del lado de la pieza
    segmentosBisel: {
      computadora: 2, // 1–4 · curvatura del bisel. Más = más polígonos
      celular: 1, // 1–2
    },
  },

  material: {
    color: '#d5dedd', // hex · metal claro de las piezas exteriores
    metalness: 0.75, // 0–1 · 0 plástico, 1 metal
    roughness: 0.28, // 0–1 · 0 espejo, 1 mate
  },

  nucleo: {
    color: '#36dcc0', // hex · color que se mezcla en las piezas de adentro (acento)
    mezclaBase: 0.4, // 0–1 · cuánto acento tienen las piezas de adentro más alejadas
    radio: 2.08, // 0,5–3 · unidades · distancia al centro donde la mezcla se apaga
    luz: {
      color: '#36dcc0', // hex · luz que sale del centro
      intensity: 8, // 0–100 · con el cubo armado
      intensityAbierto: 48, // 0–100 · con el cubo abierto (S03)
      distance: 9, // 0–20 · unidades · alcance
      decay: 1.4, // 0–2 · caída con la distancia. 2 = físico
    },
  },

  respiracion: {
    escalaMin: 0.55, // 0–1 · tamaño mínimo de cada pieza (1 = sin respiración)
    periodo: 2.86, // 1–8 s · ciclo de la onda que sale del centro
    retrasoPorDistancia: 3.2, // 0–6 · rad por unidad · cuánto se atrasa la onda hacia afuera
    desfaseAzar: 0.6, // 0–2 · rad · desorden entre piezas. 0 = mecánico
    escalaInterior: 0.85, // 0,5–1 · las piezas de adentro son un poco más chicas
    amplitudGlobal: 0.035, // 0–0,1 · fracción · cuánto se expande el cubo entero
    periodoGlobal: 4.83, // 2–10 s · ciclo del cubo entero
  },

  entrada: {
    duration: 1.2, // 0,4–3 s · de la primera pieza a la última
    stagger: 0.6, // 0–duration s · desfase del centro al borde
  },

  arrastre: {
    inclinacionInicial: 31.5, // −63–63 ° · inclinación al cargar
    rotacionInicial: 45, // 0–360 ° · giro al cargar
    giroSolo: 6.45, // 0–30 °/s · giro sin nadie tocando
    sensibilidad: 0.052, // 0,02–0,3 ° por píxel arrastrado
    inercia: 0.95, // 0–0,99 · por cuadro de 16 ms. Más = desliza más al soltar
    retornoGiroSolo: 0.02, // 0–0,2 · por cuadro · qué tan rápido vuelve al giro solo
    inclinacionMax: 63, // 0–90 ° · tope del giro vertical
    mouse: {
      x: 5.7, // 0–15 ° · giro horizontal con el cursor, sin arrastrar
      y: 3.4, // 0–15 ° · inclinación vertical con el cursor
      suavizado: 0.08, // 0,01–1 · por cuadro · 1 = sigue al cursor sin retardo
    },
  },

  apertura: {
    // Valores del prototipo aprobado. Los usa S03, todavía sin construir.
    scrub: 1, // true · 0,3–2 s · cuánto tarda en alcanzar al scroll
    distancia: [1.75, 2.5], // veces la distancia al centro · mínimo y máximo por pieza
    giro: [137, 97], // 0–180 ° · giro máximo de cada pieza en x e y al abrirse
    achicarExterior: 0.3, // 0–1 · cuánto se achican las piezas de afuera
    achicarInterior: 1, // 0–1 · 1 = las de adentro desaparecen
    miniatura: {
      ancho: 3.2, // unidades · alto sale de 16:9
      escalaInicial: 0.35, // 0–1 · tamaño al empezar a abrirse
      escalaCelular: 0.8, // 0,5–1 · en el celular
      apareceDesde: 0.35, // 0–1 · progreso de apertura en que empieza a verse
      videoDesde: 0.2, // 0–1 · progreso de apertura en que arranca V01
    },
  },
} as const;

// ─── Escena ─────────────────────────────────────────────────────────────────

export const escena = {
  fondo: {
    color: '#07090a', // hex · fondo de la página, de la escena y de la niebla
    piso: {
      color: '#050607', // hex · piso que recibe la sombra
      roughness: 0.8, // 0–1
      metalness: 0, // 0–1
      envMapIntensity: 0, // 0–3 · reflejos del estudio en el piso. 0 = negro con la sombra limpia
      y: -3.2, // −6–0 · unidades · altura del piso
    },
  },

  luz: {
    ambiente: {
      color: '#aabbbb', // hex
      intensity: 0.12, // 0–2 · relleno parejo. Mucho = escena chata
    },
    principal: {
      color: '#fff4e8', // hex · cálida
      intensity: 2.6, // 0–10
      position: [-5, 8, 6], // [x, y, z] · arriba a la izquierda
    },
    entorno: {
      environmentIntensity: 0.55, // 0–3 · reflejos del estudio
      blur: 0.04, // 0–1 · desenfoque de los reflejos
    },
  },

  sombra: {
    mapSize: 1024, // 512–4096 · nitidez. Más = más caro
    alcance: 7, // 2–15 · unidades · área que cubre. Más chica = más nítida
  },

  camara: {
    fov: 35, // 15–75 ° · bajo = tele, alto = gran angular
    elevacion: 0.076, // 0–0,5 · altura respecto de la distancia: mira levemente desde arriba
    extension: 4.6, // 3–6 · unidades · lo que se reserva para el cubo con giro y respiración
    ocupacion: 0.92, // 0,5–1 · parte del lugar del cubo que ocupa
    distanciaMin: 8, // unidades
    distanciaMax: 22, // unidades
    near: 0.1, // no tocar salvo que algo desaparezca
    far: 100,
  },

  render: {
    toneMapping: 'ACESFilmic', // 'ACESFilmic' · 'AgX' · 'Neutral'
    toneMappingExposure: 1, // 0,3–2 · exposición general
    pixelRatioMax: 1.5, // 1–2 · tope de nitidez
    antialias: true, // sí / no
  },

  niebla: {
    near: 12, // 0–50 · unidades · donde empieza
    far: 30, // 0–80 · unidades · donde tapa todo
  },
} as const;

// ─── Interfaz ───────────────────────────────────────────────────────────────

export const ui = {
  curva: [0.16, 1, 0.3, 1], // cubic-bezier(x1, y1, x2, y2) · subir y1 = arranque más fuerte
  micro: {
    duration: 0.2, // 0,15–0,25 s · botones, enlaces, control de movimiento
  },
  entrada: {
    duration: 0.6, // 0,6–0,9 s · cada línea de texto
    delay: 0.4, // 0–2 s · espera antes de la primera línea
    stagger: 0.067, // 0–0,3 s · desfase entre líneas
    y: 24, // 8–48 px · recorrido de abajo hacia arriba
  },
  enlace: {
    duration: 0.25, // 0,15–0,4 s · subrayado de izquierda a derecha
  },
  boton: {
    flechaX: 6, // 0–16 px · cuánto avanza la flecha al pasar el cursor
  },
} as const;

// ─── Puentes: no se editan ──────────────────────────────────────────────────
// Llevan los valores de arriba al CSS y a GSAP. Para cambiar algo, cambiá los objetos de arriba.

const segundosCss = (segundos: number): string => `${Math.round(segundos * 1000)}ms`;
const curvaCss = `cubic-bezier(${ui.curva.join(', ')})`;

/** Variables CSS para <html style={variablesCss}>. El CSS las usa en lugar de repetir números. */
export const variablesCss = [
  `--fondo: ${escena.fondo.color}`,
  `--ui-curva: ${curvaCss}`,
  `--ui-micro: ${segundosCss(ui.micro.duration)}`,
  `--ui-entrada: ${segundosCss(ui.entrada.duration)}`,
  `--ui-entrada-delay: ${segundosCss(ui.entrada.delay)}`,
  `--ui-entrada-stagger: ${segundosCss(ui.entrada.stagger)}`,
  `--ui-entrada-y: ${ui.entrada.y}px`,
  `--ui-enlace: ${segundosCss(ui.enlace.duration)}`,
  `--ui-boton-flecha-x: ${ui.boton.flechaX}px`,
].join('; ');

/** Curva de interfaz como trazado SVG, el formato de CustomEase. */
export const curvaGsap = `M0,0 C${ui.curva[0]},${ui.curva[1]} ${ui.curva[2]},${ui.curva[3]} 1,1`;

const NOMBRE_CURVA_GSAP = 'ui';
let curvaRegistrada: Promise<string> | null = null;

/**
 * Registra la curva de interfaz en GSAP y devuelve su nombre para usar como `ease`.
 * Carga GSAP recién cuando se llama: importar este archivo no suma GSAP a la página.
 */
export function crearCurvaGsap(): Promise<string> {
  curvaRegistrada ??= Promise.all([import('gsap'), import('gsap/CustomEase')])
    .then(([{ gsap }, { CustomEase }]) => {
      gsap.registerPlugin(CustomEase);
      CustomEase.create(NOMBRE_CURVA_GSAP, curvaGsap);
      return NOMBRE_CURVA_GSAP;
    })
    .catch((error: unknown) => {
      // Si falla la carga, el próximo llamado lo vuelve a intentar.
      curvaRegistrada = null;
      throw error;
    });
  return curvaRegistrada;
}
