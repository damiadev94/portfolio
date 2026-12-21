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
      // Piezas por lado. La pared de S03 (pared.columnas × pared.filas) tiene que entrar en lado³.
      computadora: 8, // 8 = 512 piezas · pared de 24 × 14 = 336
      celular: 8, // 8 = 512 piezas · pared de 16 × 9 = 144
    },
    lado: 2.4, // 1–4 · unidades de escena entre las piezas de las puntas
    tamano: 0.97, // 0,3–1 · fracción del espacio de cada pieza. 1 = se tocan. 0,97 = solo se ve el corte
    bisel: 0.02, // 0–0,5 · fracción del lado de la pieza
    segmentosBisel: {
      computadora: 2, // 1–4 · curvatura del bisel. Más = más polígonos y reflejos más limpios
      celular: 1, // 1–2
    },
  },

  material: {
    // Grafito con filo claro: piezas oscuras de metal y biseles que agarran la luz.
    color: '#3b4245', // hex · grafito de las piezas exteriores
    metalness: 0.85, // 0–1 · 0 plástico, 1 metal
    roughness: 0.34, // 0–1 · 0 espejo, 1 mate
    envMapIntensity: 3, // 0–3 · cuánto refleja el estudio
    clearcoat: 0.35, // 0–1 · capa de barniz encima del metal. Solo en computadora
    clearcoatRoughness: 0.32, // 0–1 · brillo de esa capa. Menos = reflejos chicos y muy fuertes
    ior: 1.65, // 1–2,33 · índice de refracción: cambia la fuerza del reflejo. Solo en computadora
    iridescence: 0, // 0–1 · tornasolado tipo burbuja de jabón. Solo en computadora. Sobre grafito deja chispas rojas
    anisotropy: 0, // 0–1 · reflejo estirado, como metal cepillado. Solo en computadora. Sobre grafito deja manchones blancos
    cepillado: 1, // 0–1 · marcas de metal cepillado en la rugosidad. 0 = liso
    variacionTono: 0.07, // 0–0,15 · diferencia de luminosidad entre piezas. 0 = todas iguales
    variacionRugosidad: 0.3, // 0–0,6 · fracción · diferencia de rugosidad entre piezas. 0 = todas iguales
    tope: 3, // 1–10 · brillo máximo de cada píxel del cubo. Sin tope, el reflejo del metal destella en puntos de colores
    rugosidadMinima: 0.24, // 0–0,5 · piso de la rugosidad. Menos = reflejos mínimos que destellan como partículas
    filo: {
      // Los biseles se aclaran: el borde de cada pieza se dibuja aunque la luz no le pegue.
      color: '#dfe8e6', // hex
      fuerza: 0.55, // 0–1 · 0 = sin filo, 1 = el bisel del color de arriba
      ancho: 0.985, // 0,9–0,999 · desde qué inclinación cuenta como bisel. Más = filo más ancho
    },
    sombra: {
      // Oclusión entre piezas: cada capa hacia adentro un poco más oscura. Se calcula una vez.
      porCapa: 0.22, // 0–0,5 · cuánto oscurece cada capa debajo de la superficie
      minima: 0.35, // 0–1 · el piso: las del centro no bajan de esto
    },
  },

  nucleo: {
    color: '#36dcc0', // hex · color que se mezcla en las piezas de adentro (acento)
    mezclaBase: 0.4, // 0–1 · cuánto acento tienen las piezas de adentro más alejadas
    radio: 2.08, // 0,5–3 · unidades · distancia al centro donde la mezcla se apaga
    luz: {
      color: '#36dcc0', // hex · luz que sale del centro
      intensity: 25, // 0–150 · con el cubo armado. En la pared de S03 manda pared.luz
      extraContacto: 1.2, // 0–3 · fracción que se suma en S05. 1 = el doble
      distance: 9, // 0–20 · unidades · alcance
      decay: 1.4, // 0–2 · caída con la distancia. 2 = físico
    },
  },

  respiracion: {
    relieve: {
      // Afuera del cubo: cada pieza entra y sale de su cara al azar, sin cambiar de tamaño.
      amplitud: 0.3, // 0–0,8 · fracción del lado de la pieza · cuánto sale (y entra) como máximo
      periodo: [3, 7], // 1–12 s · ciclo de cada pieza, al azar entre estos dos
      desorden: 0.7, // 0–1 · diferencia de amplitud entre piezas. 0 = todas igual, 1 = algunas casi quietas
    },
    // Adentro (S02 a S04): las piezas se achican y respiran con una onda que sale del centro.
    escalaAdentro: 0.8, // 0,5–1 · tamaño de las piezas adentro. 0,8 deja el aire de antes
    escalaMin: 0.6, // 0–1 · adentro · tamaño mínimo de cada pieza (1 = sin respiración)
    periodo: 6.5, // 1–10 s · adentro · ciclo de la onda que sale del centro
    retrasoPorDistancia: 3.2, // 0–6 · rad por unidad · cuánto se atrasa la onda hacia afuera
    desfaseAzar: 0.6, // 0–2 · rad · desorden entre piezas. 0 = mecánico
    escalaInterior: 0.85, // 0,5–1 · las piezas de adentro son un poco más chicas
    amplitudGlobal: 0, // 0–0,2 · fracción · cuánto se expande el cubo entero. Con las piezas casi pegadas, más de 0 las encima
    periodoGlobal: 4.83, // 2–10 s · ciclo del cubo entero
    ritmoEnfoque: 0.5, // 0,2–1 · velocidad de la respiración en S02. 0,5 = la mitad de rápido
    ritmoContacto: 1.8, // 1–3 · con el cursor sobre el botón de S05. 2 = el doble de rápido
    cambioRitmo: 1.2, // 0,3–3 s · cuánto tarda en pasar de un ritmo al otro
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
      suavizado: 0.05, // 0,01–1 · por cuadro · 1 = sigue al cursor sin retardo
    },
    giroscopio: {
      // Celular: inclinar el teléfono gira el cubo. En iPhone se pide permiso con el primer toque.
      x: 14, // 0–30 ° · giro horizontal con el teléfono inclinado del todo
      y: 9, // 0–30 ° · inclinación vertical
      rango: 25, // 5–45 ° · cuánto hay que inclinar el teléfono para llegar al tope
      suavizado: 0.08, // 0,01–1 · por cuadro
    },
  },

  cursor: {
    // Cráter: el cubo armado se abre donde está el cursor y deja ver el interior.
    // No hay en el celular ni quieto.
    radio: 2, // 0,3–2 · unidades · ancho del cráter en la superficie
    margen: 0.9, // 0–2 · unidades · el cráter empieza a abrirse con el cursor a esta distancia del borde
    profundidad: 1.8, // 0,3–2,5 · unidades desde la superficie · hasta dónde llega. 1,4 ≈ el centro
    firme: 0.65, // 0–1 · fracción de la profundidad abierta del todo; el resto se cierra de a poco
    cono: 0.3, // 0–1 · cuánto se angosta hacia adentro. 0 = túnel recto
    empuje: 1, // 0–1,5 · unidades · cuánto se corren las piezas hacia los costados
    salida: 0.45, // 0–1,5 · unidades · cuánto saltan hacia la cámara, como si estallaran
    achicar: 0.85, // 0–1 · cuánto se achican las piezas del cráter. 1 = desaparecen
    giro: 110, // 0–180 ° · giro de las piezas que se corren
    luz: 0.2, // 0–3 · cuánto se enciende el núcleo con el cursor encima
    suavizado: 0.09, // 0,01–1 · por cuadro · 1 = sigue al cursor sin retardo
  },

  ventana: {
    // Cursor sobre el cubo armado: las piezas se deslizan en línea recta hacia los bordes y abren
    // una ventana cuadrada alineada con la grilla. Se abre de a poco: primero el centro y la capa
    // de afuera, después los anillos de alrededor y las capas de adentro. No hay en el celular ni quieto.
    activa: true, // false = vuelve el cráter de antes (cubo.cursor)
    radio: 0.7, // 0,3–1,1 · unidades · medio lado de la ventana en la superficie. La cara mide 2,4
    orilla: 0.2, // 0–0,5 · unidades · marco que queda siempre cerrado: la ventana no corta las aristas
    profundidad: 1.3, // 0,3–2,5 · unidades desde la superficie · hasta dónde llega. 1,2 ≈ el centro
    cono: 0.35, // 0–1 · cuánto se angosta hacia adentro
    duracion: 1.8, // 0,3–4 s · de cerrada a abierta del todo con el cursor quieto encima
    suave: 0.25, // 0,05–1 · cuánto se superponen los turnos. Más = menos escalonado
    capas: 0.45, // 0–1 · cuánto pesa la profundidad en el turno. 0 = solo del centro hacia el borde
    reinicio: 0.6, // 0–3 · por unidad que se mueve el cursor · cuánto se achica la ventana al moverlo
    subida: 7, // 1–20 · qué tan rápido llega cada pieza a su lugar cuando le toca
    retorno: 1.1, // 0,3–4 s · cuánto tarda cada pieza en volver al irse el cursor
    borde: 0.12, // 0–0,6 · unidades · cuánto pasan las piezas el borde de la ventana
    salida: 0.12, // 0–0,6 · unidades · cuánto suben hacia la cámara para pasar sobre el borde
    achicar: 0.55, // 0–1 · cuánto se achican las piezas corridas
  },

  orbita: {
    // Las piezas cerca del puntero giran a su alrededor, cada una a su ritmo y con su eje.
    // Empieza con el cursor cerca (vibracion.alcance) y al irse desandan el giro. No hay quieto ni en el celular.
    radio: 3, // 0,3–3 · unidades · distancia al eje del cursor hasta la que giran
    velocidad: 0.9, // 0–3 · rad/s · giro con el cursor encima
    variacion: 0.6, // 0–1 · cuánto cambia la velocidad entre piezas. 0 = todas igual
    contrarias: 0.35, // 0–1 · fracción de piezas que giran al revés
    caos: 0.45, // 0–1 · cuánto se inclina el eje de cada pieza. 0 = todas en el mismo plano
    oleaje: 0.5, // 0–0,5 · fracción · cuánto se acercan y alejan del eje mientras giran
    giroPropio: 1.2, // 0–3 · cuánto giran sobre sí mismas, en vueltas por vuelta alrededor
    retorno: 1.4, // 0,3–4 s · cuánto tardan en desandar el giro al irse el cursor
    activa: false, // true = giran · apagada en la prueba de la ventana
  },

  carga: {
    // Mantener apretado el cubo armado: se contrae y se carga; al soltar, estalla y vuelve.
    espera: 0.25, // 0,1–1 s · quieto apretado antes de empezar a cargar. Menos = se confunde con un clic
    duracion: 1.4, // 0,4–3 s · de vacío a cargado del todo
    contraer: 0.22, // 0–0,5 · fracción · cuánto se juntan las piezas hacia el centro
    temblor: 1.6, // 0–3 · temblor extra cargado del todo, sobre el del cursor
    luz: 1.5, // 0–4 · cuánto se enciende el núcleo cargado del todo. 1 = el doble
    expandir: 0.55, // 0–1,5 · fracción · cuánto se separan las piezas al estallar
    pico: 0.18, // 0,05–0,5 · fracción de la vuelta en que llega al máximo
    vuelta: 1.6, // 0,5–4 s · del estallido al cubo armado
  },

  memoria: {
    // Después de un arrastre fuerte, algunas piezas quedan corridas y vuelven de a poco.
    velocidad: 0.06, // 0,01–0,3 · rad por cuadro de giro al soltar que cuenta como fuerte
    piezas: 0.3, // 0–1 · fracción de piezas que se corren
    distancia: 0.45, // 0–1,5 · unidades · cuánto se corren con un arrastre fuerte
    giro: 35, // 0–90 ° · cuánto giran
    vuelta: 4, // 1–10 s · cuánto tardan en volver a su lugar
  },

  estela: {
    // Scroll rápido: las piezas se atrasan un poco y se separan, después se acomodan.
    referencia: 2.5, // 0,5–6 · pantallas por segundo que cuentan como scroll rápido del todo
    atraso: 0.35, // 0–1 · unidades · cuánto se atrasan las piezas en vertical
    desorden: 0.7, // 0–1 · cuánto varía el atraso entre piezas. 0 = todas igual
    separar: 0.1, // 0–0,4 · fracción · cuánto se separan del centro
  },

  vibracion: {
    // Temblor de las piezas cuando el cursor se acerca al cubo armado. No hay en el celular ni quieto.
    alcance: 3, // 0,5–6 · unidades desde el borde del cubo · desde dónde empieza a temblar
    amplitud: 0.03, // 0–0,1 · unidades · cuánto se corre cada pieza con el cursor encima
    giro: 4, // 0–15 ° · cuánto gira cada pieza con el cursor encima
    frecuencia: 11, // 2–20 · temblores por segundo
    lejos: 0.35, // 0–1 · cuánto tiemblan las piezas del lado opuesto al cursor. 1 = todas igual
    suavizado: 0.08, // 0,01–1 · por cuadro · qué tan rápido sube y baja el temblor
    conCursor: false, // true = tiemblan con el cursor cerca · apagado en la prueba de la ventana. El de la carga sigue
  },

  chispas: {
    // Puntos de luz que flotan y suben adentro del cubo. Se ven por el cráter del cursor.
    cantidad: 30, // 0–800 · solo en computadora con mouse
    radio: 0.3, // 0,3–1,5 · unidades · esfera donde flotan
    tamano: 0.06, // 0,01–0,2 · unidades
    subida: 0.12, // 0–0,5 · unidades por segundo
    vaiven: 0.06, // 0–0,3 · unidades · balanceo de costado
    blanco: 0.55, // 0–1 · cuánto blanco en el centro de cada punto. El resto es acento
    intensidad: 1.6, // 0–5 · brillo con el cursor encima. Sin cursor, apagadas
  },

  nebulosa: {
    // Brillo del acento adentro del cubo. Casi apagada armado; queda al descubierto al abrirse.
    color: '#36dcc0', // hex · un solo color: el acento
    intensidad: 0.35, // 0–2 · con el cubo armado, se ve entre las piezas. En la pared se apaga
    tamano: 4.2, // 1–10 · unidades
    capas: 3, // 1–5 · planos superpuestos. Más = más volumen, más costo
    velocidad: 0.04, // 0–0,3 · cuánto se mueve el ruido por segundo
    escalaRuido: 2.4, // 0,5–6 · tamaño de las nubes. Más = más chicas
    contraste: 0.55, // 0–1 · cuánto se recortan las nubes. Más = más huecos oscuros
    intensidadCursor: 2.6, // 0–4 · cuánto sube con el cursor encima del cubo armado
    intensidadContacto: 0.6, // 0–2 · cuánto sube en S05, con el núcleo más encendido
    blanco: 0.6, // 0–1 · cuánto se aclara hacia blanco lo más brillante. 0 = solo acento
  },

  clic: {
    // Clic en el cubo armado: baja hasta S02. Con pausa o movimiento reducido, salta sin animar.
    duration: 1.8, // 0,6–3 s · duración del viaje
    ease: 'power2.inOut', // curva GSAP del viaje
  },

  enfoque: {
    // S02, en calma: el cubo entero, más chico, en su lugar de la derecha.
    escala: 0.7, // 0,4–1 · tamaño del cubo en S02 y S03. Vuelve a 1 al armarse en S04
  },

  armado: {
    // S04: el cubo se vuelve a armar de abajo hacia arriba, una capa por paso.
    capas: 5, // 1–8 · una por paso de S04
  },

  pared: {
    // S03, en el núcleo: un grupo de piezas forma delante de la cámara una pared con la imagen del
    // proyecto. Referencia: prototipos/apertura-pared. Las piezas salen de las más cercanas al punto
    // `origen`, detrás de la pared, y vuelven a su lugar antes de S04.
    columnas: { computadora: 24, celular: 16 }, // entero · columnas × filas piezas. 16:9 o cerca: la imagen se recorta, no se deforma
    filas: { computadora: 14, celular: 9 }, // entero
    largo: 4.4, // 2–6 pantallas · lo que dura S03 fija. Más = la pared se arma más lenta
    distancia: 1.5, // 1,5–5 unidades · delante de la cámara del núcleo
    ancho: { computadora: 1.6, celular: 1.5 }, // unidades · ancho de la pared. Tiene que entrar en el pasillo
    // Unidades a la derecha y arriba del eje del pasillo. En computadora a la derecha del texto; en el celular, arriba.
    centro: { computadora: [0.55, 0.05], celular: [0, 0.3] },
    origen: 0, // −3–5 unidades detrás de la pared · las piezas salen del anillo de afuera del cubo, de las más cercanas a este punto
    fases: {
      // Fracción del recorrido de S03 fija: [empieza, termina]. Termina antes de que el texto se vaya (ui.revelar.salida).
      aplanar: [0.03, 0.3], // las piezas viajan a la pared
      girar: [0.25, 0.5], // cada pieza gira y muestra su parte de la imagen
      cerrar: [0.52, 0.68], // las piezas se juntan y la imagen queda limpia
    },
    aplanar: {
      distancia: 0.4, // 0–0,6 · retardo de las piezas lejos del centro de la pared
      azar: 0.2, // 0–0,4 · retardo al azar
      tramo: 0.4, // 0,1–1 · lo que tarda cada pieza. distancia + azar + tramo ≤ 1
      alcance: 1.25, // 1–2 · distancia (en mitades de la pared) que cuenta como borde
      arco: [0.15, 0.5], // 0–1,5 unidades de escena · cuánto salta cada pieza hacia la cámara en el viaje: mínimo y máximo
      vuelta: 2.4, // 0–4 rad · giro de costado de cada pieza en el viaje
    },
    girar: {
      distancia: 0.6, // 0–0,7 · retardo del centro hacia afuera
      azar: 0.12, // 0–0,3 · retardo al azar
      tramo: 0.28, // 0,1–1 · lo que tarda cada pieza. distancia + azar + tramo ≤ 1
      ancho: 1.6, // 0,5–3 · peso de lo horizontal en la distancia al centro: más = la imagen se abre en óvalo ancho
      alto: 0.9, // 0,5–3 · peso de lo vertical
      alcance: 1.85, // 1–3 · distancia que cuenta como borde
    },
    relleno: [0.8, 1.04], // 0,5–1,1 · fracción de la celda que ocupa cada pieza: abierta y cerrada
    imagen: {
      brillo: 0.06, // 0–0,3 · cuánto de la luz de la pieza se suma a la imagen
      fiel: 1, // 0–1 · compensa el mapeo de tono para que la imagen se vea como A01. 0 = sin compensar
      techo: 0.75, // 0,5–0,99 · brillo máximo de la imagen. Más de 0,77 hace brillar los blancos con el bloom
    },
    video: {
      desde: 0.5, // 0–1 · cuánto tiene que estar formada la pared para que corra V01
    },
  },

  viaje: {
    // Prueba "Entrar al cubo": el scroll lleva la cámara por adentro del cubo (escena/viaje.ts).
    // Medidas en unidades de escena con el cubo de `lado` unidades, centrado en 0. La cámara del
    // hero mira de frente (+z hacia la cámara).
    lado: 8, // 4–12 · unidades · medida del cubo en la escena. La cámara del hero se aleja en proporción
    scrub: 1, // 0,3–3 s · ScrollTrigger · cuánto tarda la cámara en alcanzar al scroll
    // Puntos fijos de la cámara entre el hero y la salida. `en`: momento del scroll en que la cámara
    // pasa por el punto: [escena, borde de la escena, altura de ese borde en la pantalla (0 arriba, 1 abajo)].
    // `parada`: la cámara frena al llegar y arranca de a poco al irse.
    puntos: [
      { nombre: 'frente', en: ['enfoque', 'top', 0.7], posicion: [0, 0.4, 7.2], mira: [0, 0, 0], parada: false },
      { nombre: 'adentro', en: ['enfoque', 'top', 0], posicion: [0, 0, 2.4], mira: [0, 0, -8], parada: true },
      { nombre: 'nucleo', en: ['proyectos', 'top', 0], posicion: [0, 0, 0.9], mira: [0, 0, -8], parada: true },
      { nombre: 'nucleoFin', en: ['proyectos', 'bottom', 1], posicion: [0, 0, 0.9], mira: [0, 0, -8], parada: true },
      { nombre: 'proceso', en: ['proceso', 'top', 0], posicion: [0, 0, 0.3], mira: [0, 0, -8], parada: true },
      { nombre: 'procesoFin', en: ['proceso', 'bottom', 1.85], posicion: [0, 0, -3.6], mira: [0, 0, -12], parada: true },
      { nombre: 'salida', en: ['contacto', 'top', 0.75], posicion: [-0.8, 0.3, -6.8], mira: [-7, 0, -9], parada: false },
    ],
    rodeo: {
      // S05: de la salida, la cámara gira alrededor del cubo hasta el plano del hero (cubo entero a la derecha).
      lado: -1, // −1 por la izquierda, 1 por la derecha
      puntos: 3, // 1–6 · puntos intermedios del giro. Más = arco más redondo
      // Termina cuando el scroll llega al final (S05 es la última escena).
    },
    fases: {
      // Tramos del viaje, como [punto, fracción hacia el siguiente]. Puntos: 'hero', los de arriba,
      // 'rodeo1'… y 'fin'.
      alinear: [['hero', 0], ['hero', 0.7]], // el cubo deja de girar y queda de frente a la cámara
      pasillo: [['hero', 0.72], ['adentro', 0]], // se abre el pasillo
      adentro: [['hero', 0.8], ['frente', 0.85]], // la luz pasa de la de afuera a la del núcleo
      afuera: [['salida', 0], ['rodeo1', 0.5]], // vuelve la luz de afuera
      pared: [['nucleo', 0], ['nucleoFin', 0]], // S03: la pared se arma (sus fases en cubo.pared.fases)
      deja: [['nucleoFin', 0], ['nucleoFin', 0.7]], // las piezas de la pared vuelven a su lugar antes de que la cámara avance
      cierre: [['salida', 0.4], ['fin', 0]], // el pasillo se cierra
    },
    pasillo: {
      radio: 1.5, // 0,8–3 unidades · hueco del pasillo. La cámara necesita cerca.max libre alrededor
      alcance: 4.4, // 2–6 unidades · hasta dónde se corren las piezas: de 0 a alcance pasan a radio–alcance
      achicar: 0.5, // 0–1 · cuánto se achican las piezas apretadas contra la pared del pasillo
      retardoCentro: 0.55, // 0–1 · peso de la distancia al eje en el retardo: el centro se abre primero
      retardoFondo: 0.45, // 0–1 · peso de la profundidad: la cara de adelante se abre primero
      tramo: 0.35, // 0,1–1 · lo que tarda cada pieza
    },
    cerca: {
      // Piezas cerca de la cámara: se achican para no atravesar la lente.
      max: 1.2, // unidades · empiezan a achicarse
      min: 0.35, // unidades · ya en 0
    },
    mirada: {
      grados: 3, // 0–8 ° · adentro, el cursor inclina la mirada
      suavizado: 0.06, // 0,01–1 · por cuadro
    },
    adentro: {
      // Luz adentro del cubo: sin sombra ni luz direccional, solo el núcleo y la niebla.
      principal: 0, // 0–1 · fracción de la luz principal que queda
      contraluz: 0.15, // 0–1 · fracción de la contraluz
      ambiente: 0.6, // 0–1 · fracción del ambiente
      reflejos: 0.35, // 0–1 · fracción de los reflejos del estudio
      nucleo: 9, // 0–200 · intensidad de la luz del núcleo. Baja: adentro está oscuro y se notan las luces de S02
      colorNucleo: '#9fbdb8', // hex · el acento apagado: el acento pleno queda para las piezas que se encienden
      distanciaNucleo: 10, // 0–40 unidades · alcance
      nieblaNear: 2, // 0–20 unidades
      nieblaFar: 13, // 0–40 unidades
      nebulosa: 0, // 0–1 · cuánto queda de la nebulosa. Con la cámara en el núcleo, la tapa
      neutro: 0.85, // 0–1 · las piezas de adentro pierden el acento y quedan metal: el acento queda para lo que se enciende
      fov: { computadora: 58, celular: 80 }, // 35–90 ° · más abierto adentro: se ven las dos paredes del pasillo. El celular es angosto: más
      resolucion: 0.7, // 0,5–1 · fracción de la resolución adentro: las paredes llenan la pantalla y cuestan. 1 = igual que afuera
      // Punto de fuga adentro, en fracción de la pantalla [x, y]. Afuera es el centro del lugar del cubo.
      centro: { computadora: [0.6, 0.5], celular: [0.5, 0.36] },
    },
    contacto: {
      nucleo: 1.2, // 0–3 · fracción que se suma al núcleo cuando el cubo queda entero en S05
    },
    luces: {
      // S02: cada idea, al aparecer, enciende en acento una franja de las paredes del pasillo.
      // Franjas de profundidad, en unidades de escena sobre el eje (la cámara de S02 está en 2,4): una por idea, cada una más al fondo.
      franjas: [
        [1.6, 0.4],
        [0.2, -1.0],
        [-1.2, -2.6],
      ],
      interior: 2.6, // unidades · solo las piezas que quedan contra la pared del pasillo (cerca del eje antes de abrirse)
      proporcion: 0.5, // 0–1 · cuántas de esas se encienden. Menos = más salteado
      intensidad: 1.1, // 0–2 · luz propia del acento. Hasta ~1,6 no pasa el umbral del bloom: parece luz y no neón
      desdeX: -0.3, // unidades · solo las piezas a la derecha de esto: las de detrás del texto no se encienden
    },
    capas: {
      // S04: cinco capas cruzan el pasillo, una por paso: las capas de piezas delante de la cámara de
      // 'proceso'. Se cierran cuando la pared de S03 vuelve a su lugar y cada una se abre como una
      // puerta (dos hojas) cuando entra su paso. Abiertas, quedan encendidas.
      // Si el cubo tiene menos capas delante (celular), las primeras abren una hoja por paso.
      cantidad: 5, // pasos de S04
      radio: 1.9, // unidades · las piezas de la capa hasta esta distancia del eje forman la puerta
      delante: 1.2, // unidades · la primera capa está al menos así de lejos delante de la cámara de 'proceso'. La última es la cara de atrás
      arco: 0.9, // unidades · al abrirse, las hojas se van hacia el fondo y vuelven
      luz: 0.8, // 0–1,4 · luz propia de una capa abierta, en fracción de la de S02 (luces.intensidad)
    },
    humo: {
      // Humo oscuro detrás del texto, sobre la imagen del canvas: las piezas nunca compiten con la letra.
      // Ocupa la columna del texto (izquierda en computadora, abajo en el celular) con un borde de nube.
      afuera: 0.45, // 0–1 · cuánto oscurece en el hero y en S05
      adentro: 0.94, // 0–1 · cuánto oscurece adentro del cubo
      borde: { computadora: 0.52, celular: 0.66 }, // 0–1 · fracción de la pantalla hasta donde llega (desde la izquierda o desde abajo)
      suave: 0.22, // 0,05–0,5 · ancho del borde, en fracción de la pantalla
      ondas: 0.12, // 0–0,3 · cuánto se ondula el borde con el ruido
      escala: 2.6, // 0,5–8 · tamaño de las volutas. Más = más chicas
      textura: 0.3, // 0–1 · variación de la oscuridad adentro del humo. 0 = parejo
      velocidad: 0.02, // 0–0,2 · cuánto se mueve por segundo. Quieto, no se mueve
    },
    universo: {
      // Fondo con profundidad: nebulosas lejanas, piezas sueltas desenfocadas y polvo.
      // Todo lejos del cubo y sin niebla: se mueve menos que el cubo al moverse la cámara.
      adentro: 0.8, // 0–1 · cuánto se ve adentro del cubo (por el final del pasillo)
      nebulosas: {
        cantidad: 6, // 0–10
        distancia: [70, 130], // unidades · de la cámara del hero
        tamano: [60, 120], // unidades · lado de cada nube
        colores: ['#55716c', '#3b5566', '#36dcc0'], // hex · gris verdoso, gris azulado y apenas acento
        acento: 0.18, // 0–1 · cuánto del último color (el acento) entra en cada nube
        intensidad: 3, // 0–5 · sin pasar el umbral del bloom: luz tenue, no neón
        escala: 2.2, // 0,5–6 · tamaño de las volutas. Más = más chicas
        contraste: 0.35, // 0–1 · más = más huecos oscuros
        velocidad: 0.01, // 0–0,1 · por segundo
      },
      piezas: {
        cantidad: { computadora: 90, celular: 45 },
        distancia: [24, 95], // unidades · del centro
        tamano: [1.6, 5], // unidades · lado
        desenfoque: [0.15, 0.7], // 0–1 · borde borroso, de la más cercana a la más lejana
        brillo: [0.05, 0.16], // 0–1 · color de las piezas: apenas más claras que el fondo
        acento: 0.08, // 0–1 · fracción de piezas con un poco de acento
        giro: 2, // ° por segundo · giran despacio
      },
      polvo: {
        cantidad: { computadora: 600, celular: 240 },
        distancia: [3, 45], // unidades · del centro
        tamano: [1, 2.6], // píxeles a distancia 10
        brillo: 0.35, // 0–1
        deriva: 0.15, // unidades por segundo · se mueve despacio
      },
    },
    quieto: {
      // Movimiento reducido: sin viaje de cámara. Un plano fijo por escena y un fundido entre planos.
      // Cada plano es un punto del viaje; se pasa al siguiente cuando su escena llega a `umbral` de la pantalla.
      planos: ['hero', 'adentro', 'nucleo', 'proceso', 'fin'],
      umbral: 0.5, // 0–1 · fracción de la pantalla antes de la marca del punto
      fundido: 0.35, // 0,1–1 s · lo que tarda en apagarse y volver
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
    cursor: {
      // Luz que sigue al cursor: los reflejos corren por los biseles. Solo con mouse.
      color: '#fff4e8', // hex
      intensity: 3, // 0–30 · sobre el grafito, más deja un manchón blanco
      adelante: 3, // 0–8 · unidades · distancia delante del centro del cubo, hacia la cámara
      distance: 10, // 0–20 · unidades · alcance
      decay: 1.6, // 0–2
      seguimiento: 0.1, // 0,01–1 · por cuadro · 1 = pegada al cursor
      fundido: 0.6, // 0,1–2 s · aparece o se va al entrar o salir el cursor
    },
    ambiente: {
      color: '#aabbbb', // hex
      intensity: 0.12, // 0–2 · relleno parejo. Mucho = escena chata
    },
    principal: {
      color: '#6c6156', // hex · cálida y apagada
      intensity: 2.6, // 0–10
      position: [2.5, 8, 6], // [x, y, z] · arriba, un poco a la derecha
    },
    contraluz: {
      color: '#dfe8ff', // hex · fría, separa las aristas del fondo
      intensity: 1.2, // 0–6
      position: [6, 3, -7], // [x, y, z] · atrás a la derecha
    },
    entorno: {
      environmentIntensity: 0.7, // 0–3 · reflejos del estudio
      blur: 0.02, // 0–1 · desenfoque de los reflejos. Menos = bisel más definido
      paredes: '#0c0e0f', // hex · sala oscura del estudio
      principal: 7, // 0–20 · panel grande arriba a la izquierda
      techo: 3, // 0–20 · franja larga arriba
      contraluz: 4, // 0–20 · franja vertical atrás a la derecha
      relleno: 0.8, // 0–5 · panel chico adelante a la derecha
    },
  },

  sombra: {
    mapSize: {
      computadora: 1024, // 512–4096 · nitidez. Más = más caro
      celular: 1024,
    },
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
    color: '#121616', // hex · color al que se funde lo lejano
    near: 12, // 0–50 · unidades · donde empieza
    far: 30, // 0–80 · unidades · donde tapa todo
  },

  post: {
    // Efectos sobre la imagen ya dibujada.
    bloom: {
      intensity: 0.12, // 0–3 · resplandor de lo que brilla. Bajado 40 % (auditoría 2026-12-19)
      luminanceThreshold: 1, // 0–1 · desde qué brillo resplandece. 1 = solo luces y nebulosa
      radius: 0.4, // 0–1 · cuánto se abre el resplandor
      celular: false, // sí / no · en el celular cuesta mucho
    },
    vineta: {
      offset: 1, // 0–2 · dónde empieza a oscurecer. Más = más cerca del centro
      darkness: 1.3, // 0–2 · cuánto oscurece los bordes
    },
    grano: {
      opacity: 0.1, // 0–0,3 · textura de película. Quieto, no cambia
    },
  },

  grilla: {
    // Grilla blanca en el fondo, revelada en un círculo alrededor del cursor. Solo con mouse.
    activa: false, // true = se ve · apagada en la prueba del cursor de esquinas
    celda: 64, // 16–160 px · lado de cada cuadrado
    grosor: 1, // 0,5–3 px · ancho de las líneas
    opacidad: 0.07, // 0–0,3 · en el centro del círculo
    radio: 280, // 80–600 px · alcance del círculo
    borde: 0.65, // 0–1 · fracción del radio que se desvanece. 1 = todo degradé, 0 = borde duro
    seguimiento: 0.12, // 0,01–1 · por cuadro · 1 = pegado al cursor
    fundido: 0.5, // 0,1–2 s · aparece o se va al entrar o salir el cursor
    sobreCubo: 0.25, // 0–1 · cuánto queda encima del cubo armado. 0 = se apaga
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
  revelar: {
    // Texto de S02 a S05: cada línea visible aparece en orden con el scroll y se va en el mismo
    // orden al dejar la escena (va y vuelve con él). Las reglas son de ScrollTrigger, sobre la escena.
    linea: {
      // Entrada: cada línea aparece mientras sube por la pantalla, en orden (la de más arriba primero).
      desde: 0.95, // 0–1 · fracción de la pantalla donde está su borde de arriba al empezar a aparecer
      recorrido: 0.45, // 0,1–1 pantallas de scroll · lo que tarda cada línea en aparecer del todo
    },
    salida: {
      // Las escenas fijas (S02, S03 y S04) se vacían antes de soltarse. S05, la última, no.
      inicio: 'bottom 175%', // falta tres cuartos de pantalla para que la escena se suelte
      fin: 'bottom 105%', // ya no queda ninguna línea
    },
    y: 24, // 0–48 px · recorrido de abajo hacia arriba al entrar, y hacia arriba al irse
    solapamiento: 0.35, // 0–1 · cuánto se pisa una línea con la siguiente. 0 = de a una, 1 = todas juntas
    pasos: {
      // Pasos de S04: entran de a uno mientras la escena está fija.
      inicio: 'top top', // S04 queda fija
      fin: 'bottom 185%', // el último paso entra antes de que empiece la salida
    },
    ease: 'power2.inOut', // curva GSAP de cada línea
    scrub: true, // true = pegado al scroll · 0–2 s = cuánto tarda en alcanzarlo
  },
  lectura: {
    // S02: el texto sube con el scroll dentro de una ventana fija; la línea que se lee pasa por el
    // centro y el texto se funde arriba y abajo. Sube desde que la escena queda fija hasta ui.revelar.salida.inicio.
    largo: 2.6, // 2–4 pantallas · lo que mide S02. Más = el texto sube más lento
    fundido: 0.3, // 0,1–0,45 · fracción de la ventana que se funde arriba y abajo
    altoCelular: 0.5, // 0,35–0,65 pantallas · alto de la ventana del texto en el celular (el cubo va arriba)
    luz: 0.12, // 0,05–0,3 · fracción de la subida que tarda en encenderse la franja de cada idea al llegar al centro
  },
  cursor: {
    // Cursor propio: un cuadrado como una pieza. Solo con mouse y con movimiento.
    tamano: 10, // 4–20 px · normal
    tamanoEnlace: 40, // 16–80 px · sobre enlaces, botones y el cubo clicable
    tamanoArrastre: 24, // 10–60 px · sobre el cubo, que se arrastra
    tamanoVer: 76, // 40–140 px · sobre la miniatura de S03, con la palabra "Ver"
    seguimiento: 0.28, // 0,05–1 · por cuadro · 1 = pegado al puntero
    esquinas: {
      // Sobre un enlace o botón, el cuadrado se abre en 4 esquinas que lo enmarcan.
      largo: 10, // 4–24 px · largo de cada brazo
      grosor: 1.5, // 1–3 px
      margen: 8, // 0–24 px · aire entre el elemento y las esquinas
      apretado: 2, // 0–24 px · margen mientras se aprieta el botón del mouse
      atraccion: 0.12, // 0–0,4 · cuánto se corre el marco hacia el puntero
      seguimiento: 0.22, // 0,05–1 · por cuadro · 1 = saltan sin viajar
      maximo: 480, // 100–1000 px · un elemento más ancho o más alto no se enmarca
    },
  },
  transicion: {
    // Paso del inicio a la página del proyecto: la miniatura crece hasta ser la página.
    duration: 0.7, // 0,3–1,5 s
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
  // El cuadrado del cursor mide lo que el estado más grande y se achica con scale.
  `--ui-cursor-ver: ${ui.cursor.tamanoVer}px`,
  `--ui-cursor-normal: ${ui.cursor.tamano / ui.cursor.tamanoVer}`,
  `--ui-cursor-enlace: ${ui.cursor.tamanoEnlace / ui.cursor.tamanoVer}`,
  `--ui-cursor-arrastre: ${ui.cursor.tamanoArrastre / ui.cursor.tamanoVer}`,
  `--ui-cursor-largo: ${ui.cursor.esquinas.largo}px`,
  `--ui-cursor-grosor: ${ui.cursor.esquinas.grosor}px`,
  `--ui-transicion: ${segundosCss(ui.transicion.duration)}`,
  `--pared-largo: ${cubo.pared.largo * 100}vh`,
  `--lectura-largo: ${ui.lectura.largo * 100}vh`,
  `--lectura-fundido: ${ui.lectura.fundido * 100}%`,
  `--lectura-alto-celular: ${ui.lectura.altoCelular * 100}svh`,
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
