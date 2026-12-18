/**
 * Valores del cubo: piezas, respiración, giro, luz y cámara.
 * Salen de docs/DESIGN-SPEC.md (sección "Escena 3D") y de prototipos/cubo.html.
 * Es el único lugar donde viven: si cambia el diseño, se cambia acá.
 */

/** Mismo corte que la grilla de 12 columnas en tokens.css. */
export const CONSULTA_COMPUTADORA = '(min-width: 1024px)';

export const configCubo = {
  colores: {
    fondo: 0x07090a,
    piso: 0x050607,
    metal: 0xd5dedd,
    acento: 0x36dcc0,
  },

  piezas: {
    /** Piezas por lado: 13 × 13 × 13 = 2197 y 9 × 9 × 9 = 729. */
    porLadoComputadora: 13,
    porLadoCelular: 9,
    /** Distancia entre los centros de las piezas de las puntas, en unidades de la escena. */
    ladoCubo: 2.4,
    /** Tamaño de cada pieza respecto del espacio que le toca. */
    tamanoRelativo: 0.78,
    /** Bisel: 14 % del lado de la pieza. */
    bisel: 0.14,
    segmentosBiselComputadora: 2,
    segmentosBiselCelular: 1,
    metalicidad: 0.75,
    rugosidad: 0.28,
    /** Mezcla con el acento de las piezas de adentro: base + cercanía al centro. */
    mezclaNucleoBase: 0.4,
    /** Distancia al centro en la que la mezcla del núcleo llega a cero. */
    radioNucleo: 2.08,
  },

  respiracion: {
    /** Cada pieza va del 55 % al 100 % de su tamaño. */
    escalaMinima: 0.55,
    /** Velocidad de la onda en radianes por segundo: un ciclo cada 2,9 s. */
    velocidadOnda: 2.2,
    /** Cuánto se atrasa la onda por unidad de distancia al centro. */
    retrasoPorDistancia: 3.2,
    /** Desfase al azar por pieza, para que no se vea mecánico. */
    desfaseAzar: 0.6,
    /** Las piezas de adentro son un poco más chicas. */
    escalaInterior: 0.85,
    /** El cubo entero se expande y contrae un 3,5 %, un ciclo cada 4,8 s. */
    amplitudPulso: 0.035,
    velocidadPulso: 1.3,
  },

  entrada: {
    /** Las piezas crecen desde el centro hacia afuera en 1,2 s. */
    duracionMs: 1200,
    /** Parte de la duración que ocupa el escalonado del centro al borde. */
    escalonado: 0.5,
  },

  giro: {
    /** Posición de arranque, en radianes. */
    inclinacionInicial: 0.55,
    rotacionInicial: 0.785,
    /** Giro solo, en radianes por cuadro de 16 ms. */
    velocidadSola: 0.0018,
    /** Radianes por píxel arrastrado. */
    sensibilidadArrastre: 0.0009,
    /** Cuánto conserva la inercia por cuadro de 16 ms. */
    inercia: 0.95,
    /** Qué tan rápido vuelve al giro solo después de soltar. */
    retornoGiroSolo: 0.02,
    /** Inclinación máxima: ±63°. */
    inclinacionMaxima: 1.1,
    /** Inclinación que agrega el mouse sin arrastrar, en radianes. */
    inclinacionMouseX: 0.1,
    inclinacionMouseY: 0.06,
    suavizadoMouse: 0.08,
    /** Debajo de esta velocidad la inercia se da por terminada. */
    velocidadMinima: 0.00002,
  },

  luz: {
    ambiente: { color: 0xaabbbb, intensidad: 0.12 },
    principal: {
      color: 0xfff4e8,
      intensidad: 2.6,
      posicion: [-5, 8, 6] as const,
      tamanoSombra: 1024,
      alcanceSombra: 7,
    },
    nucleo: { intensidad: 8, distancia: 9, caida: 1.4 },
    entorno: { desenfoque: 0.04, intensidad: 0.55 },
  },

  escena: {
    alturaPiso: -3.2,
    nieblaCerca: 12,
    nieblaLejos: 30,
    maximoPixeles: 1.5,
  },

  camara: {
    campoVisual: 35,
    /** Altura de la cámara respecto de su distancia: mira el cubo levemente desde arriba. */
    elevacion: 0.076,
    /** Tamaño en pantalla que se reserva para el cubo, en unidades, con giro y respiración. */
    extension: 4.6,
    /** Parte del lugar del cubo que ocupa: deja aire alrededor. */
    ocupacion: 0.92,
    distanciaMinima: 8,
    distanciaMaxima: 22,
  },
} as const;
