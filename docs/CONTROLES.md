# Controles: palancas de 3D y animación

**Estado:** referencia para todos los proyectos · 2026-12-18
Sirve para pedir ajustes con números (“al cubo subile 0,2 de metalicidad”) y que Claude Code los aplique sin interpretar. También sirve para tocarlos a mano.

---

## 1. Cómo pedir un cambio

Formato: **[qué cosa] + [palanca] + [operación] + [valor]**

| Decís | Significa | Ejemplo con `metalness = 0,6` |
|---|---|---|
| “subile 0,2” / “+0,2” | Sumar | 0,6 → 0,8 |
| “bajale 0,2” / “−0,2” | Restar | 0,6 → 0,4 |
| “ponelo en 0,7” / “= 0,7” | Fijar | 0,6 → 0,7 |
| “×1,5” / “50 % más” | Multiplicar | 0,6 → 0,9 |
| “el doble” / “la mitad” | ×2 / ×0,5 | 0,6 → 1 (tope) / 0,3 |
| “un toque más” | Un **paso** de la tabla (columna Paso) | 0,6 → 0,65 |
| “mucho más” | Tres pasos | 0,6 → 0,75 |

Reglas que Claude Code sigue siempre:

1. **Respeta el rango.** Si el resultado se pasa, lo deja en el tope y avisa (“metalness ya está en 1”).
2. **Responde antes → después:** `cubo.material.metalness 0,6 → 0,8 (cubo.config.ts)`.
3. **Cambia el valor en el archivo de config**, nunca un número suelto en el código.
4. Si el pedido es ambiguo (“más brillante” puede ser rugosidad, exposición o emisión), propone la palanca y no adivina.

Atajos de palabras comunes, para cuando no te acordás del nombre:

| Querés que se vea… | Palanca principal | Segunda opción |
|---|---|---|
| Más metálico | `metalness` ↑ | `envMapIntensity` ↑ |
| Más brillante / pulido | `roughness` ↓ | `clearcoat` ↑ |
| Más mate | `roughness` ↑ | `envMapIntensity` ↓ |
| Que brille solo / encendido | `emissiveIntensity` ↑ | bloom `intensity` ↑ |
| Más vidrio | `transmission` ↑ | `ior`, `thickness` |
| Más oscuro / claro en general | `toneMappingExposure` | intensidad de luces |
| Más profundidad / atmósfera | `fog.near` ↓ / `fog.far` ↓ | `environmentIntensity` ↓ |
| Más lento / rápido | `duration` | `timeScale` |
| Más suave al frenar | `ease` más fuerte (`power2` → `power4` / `expo`) | `duration` ↑ |
| Más “de a uno” | `stagger` ↑ | |
| Que el scroll lo siga más pegado | `scrub` ↓ (`1` → `0.5`, `true` = sin retardo). En el cubo del inicio: `cubo.recorrido.suavizado` ↓ | |

---

## 2. Nombres de palanca

Cada palanca tiene un nombre fijo con forma `elemento.grupo.propiedad`:

```text
cubo.material.metalness
cubo.respiracion.amplitud
luz.principal.intensity
camara.fov
s03.apertura.scrub
ui.entrada.duration
```

- **elemento**: la pieza o escena (`cubo`, `fondo`, `s01`, `ui`).
- **grupo**: el tipo de palanca (`material`, `luz`, `respiracion`, `apertura`, `entrada`).
- **propiedad**: el nombre real de la librería, en inglés, para que coincida con la documentación.

Todos viven en **un archivo de config por proyecto** (por ejemplo `src/escena/cubo.config.ts` o `src/config/controles.ts`). Ver la sección 7.

---

## 3. Three.js (y React Three Fiber)

En R3F las propiedades son las mismas, como props: `<meshStandardMaterial metalness={0.8} />`. Los vectores van como arreglo: `position={[0, 1, 0]}`.

### Material: `MeshStandardMaterial` / `MeshPhysicalMaterial`

| Palanca | Rango | Paso | Qué hace |
|---|---|---|---|
| `color` | hex | — | Color base. Con metal alto, es el color del reflejo |
| `metalness` | 0 – 1 | 0,05 | 0 plástico/pintura, 1 metal. Casi siempre 0 o 1; intermedios para metal sucio |
| `roughness` | 0 – 1 | 0,05 | 0 espejo, 1 mate. La palanca que más cambia el “brillo” |
| `envMapIntensity` | 0 – 3 | 0,1 | Cuánto refleja el entorno. Metal sin entorno se ve negro |
| `emissive` | hex | — | Color de luz propia |
| `emissiveIntensity` | 0 – 10 | 0,25 | Fuerza de la luz propia. Arriba de 1 activa el bloom |
| `opacity` | 0 – 1 | 0,05 | Requiere `transparent: true` |
| `clearcoat` * | 0 – 1 | 0,1 | Capa de barniz encima (auto, laca) |
| `clearcoatRoughness` * | 0 – 1 | 0,05 | Rugosidad de ese barniz |
| `transmission` * | 0 – 1 | 0,1 | Vidrio: deja pasar la luz. Caro en el celular |
| `ior` * | 1 – 2,33 | 0,05 | Refracción. Agua 1,33 · vidrio 1,5 · diamante 2,33 |
| `thickness` * | 0 – 5 | 0,1 | Grosor del vidrio (cuánto deforma) |
| `iridescence` * | 0 – 1 | 0,1 | Tornasolado tipo burbuja de jabón |
| `sheen` * | 0 – 1 | 0,1 | Brillo de tela o terciopelo |
| `anisotropy` * | 0 – 1 | 0,1 | Metal cepillado |
| `flatShading` | sí / no | — | Caras planas, look facetado |

\* Solo en `MeshPhysicalMaterial`. Cuesta más rendimiento: usalo si hace falta.

Presets de partida:

| Preset | metalness | roughness | extra |
|---|---|---|---|
| Acero pulido | 1 | 0,15 | envMapIntensity 1,2 |
| Aluminio cepillado | 1 | 0,35 | anisotropy 0,6 |
| Metal satinado | 0,75 | 0,28 | — |
| Plástico mate | 0 | 0,7 | — |
| Cerámica | 0 | 0,2 | clearcoat 0,5 |
| Vidrio | 0 | 0,05 | transmission 1 · ior 1,5 · thickness 0,5 |

### Luces

Desde three r155 las intensidades son físicas: los números son más altos que en tutoriales viejos.

| Palanca | Rango típico | Paso | Qué hace |
|---|---|---|---|
| `ambientLight.intensity` | 0 – 2 | 0,1 | Relleno parejo, sin sombra. Mucho = escena chata |
| `hemisphereLight.intensity` | 0 – 3 | 0,1 | Cielo arriba, piso abajo. Más natural que la ambiente |
| `directionalLight.intensity` | 0 – 10 | 0,25 | Sol: luz principal con sombra |
| `directionalLight.position` | [x, y, z] | 0,5 | Desde dónde ilumina |
| `pointLight.intensity` | 0 – 100+ | ×1,5 | Bombita. Depende de la distancia |
| `pointLight.distance` / `decay` | 0 – ∞ / 0 – 2 | — | Alcance y caída (2 = físico) |
| `spotLight.angle` / `penumbra` | 0 – 1,57 / 0 – 1 | 0,05 | Apertura del cono y borde suave |
| `light.color` | hex | — | Cálida ≈ `#ffe2c4`, fría ≈ `#cfe3ff` |
| `scene.environmentIntensity` | 0 – 3 | 0,1 | Fuerza del entorno (HDRI) sobre todo |

### Sombras

| Palanca | Rango | Qué hace |
|---|---|---|
| `light.shadow.mapSize` | 512 – 4096 | Nitidez. 1024 en celular, 2048 en compu |
| `light.shadow.radius` | 0 – 10 | Borde suave (con `PCFSoftShadowMap`) |
| `light.shadow.bias` | −0,001 – 0 | Corrige rayas en la superficie (“acné”) |
| `light.shadow.camera` (left, right, top, bottom) | — | Área que cubre: más chica = más nítida |

### Cámara

| Palanca | Rango | Paso | Qué hace |
|---|---|---|---|
| `fov` | 15 – 75 | 5 | Lente. Bajo = tele, plano y elegante. Alto = gran angular, deforma |
| `position` | [x, y, z] | 0,5 | Dónde está |
| `lookAt` / `target` | [x, y, z] | — | Adónde mira |
| `near` / `far` | 0,1 / 100 | — | Recorte. No tocar salvo que algo desaparezca |

### Render y color

| Palanca | Rango | Paso | Qué hace |
|---|---|---|---|
| `toneMapping` | ACES / AgX / Neutral | — | Cómo se comprimen las luces fuertes. AgX y Neutral respetan mejor los colores de marca |
| `toneMappingExposure` | 0,3 – 2 | 0,1 | Exposición general, como en una cámara |
| `setPixelRatio` | 1 – 2 | — | Nitidez contra rendimiento. Tope 1,5 |
| `fog.color` / `near` / `far` | hex / número | 1 | Niebla lineal: empieza en `near`, tapa todo en `far` |
| `fogExp2.density` | 0 – 0,2 | 0,01 | Niebla exponencial, más natural |

### Postproceso (pmndrs `postprocessing` / `@react-three/postprocessing`)

| Efecto | Palancas | Rango | Qué hace |
|---|---|---|---|
| Bloom | `intensity` · `luminanceThreshold` · `luminanceSmoothing` · `radius` | 0 – 3 · 0 – 1 · 0 – 1 · 0 – 1 | Resplandor. El umbral decide qué brilla: subilo para que brille solo lo emisivo |
| Viñeta | `offset` · `darkness` | 0 – 1 · 0 – 1 | Oscurece bordes |
| Grano | `opacity` | 0 – 0,3 | Textura de película |
| Profundidad de campo | `focusDistance` · `bokehScale` | 0 – 1 · 0 – 10 | Desenfoque. Caro |
| Aberración cromática | `offset` | [0 – 0,005] | Borde de color. Usar muy poco |

### Transformaciones y movimiento propio

| Palanca | Unidad | Qué hace |
|---|---|---|
| `position` | unidades de escena | Ubicación |
| `rotation` | radianes (π ≈ 3,14 = 180°) | Giro. Pedilo en grados y Claude convierte |
| `scale` | 1 = tamaño original | Tamaño |
| `velocidad` (propia) | rad/s o ciclos/s | Para giros y loops en `useFrame` / `requestAnimationFrame` |
| `amplitud` (propia) | fracción | Cuánto se mueve una oscilación |
| `periodo` (propia) | segundos | Cuánto dura un ciclo |
| `amortiguacion` / `inercia` (propia) | 0 – 1 | Cuánto tarda en frenar al soltar el arrastre. 0,9 = mucho deslizamiento |

---

## 4. GSAP

### Tween y timeline

| Palanca | Rango | Paso | Qué hace |
|---|---|---|---|
| `duration` | 0,1 – 3 s | 0,1 | Cuánto dura |
| `delay` | 0 – 2 s | 0,05 | Espera antes de empezar |
| `ease` | ver abajo | — | Carácter del movimiento |
| `stagger` | 0 – 0,3 s | 0,02 | Desfase entre elementos. También `{ each, from: "center" \| "end" \| "random" }` |
| `repeat` / `yoyo` | −1 = infinito / sí-no | — | Repetir e ir y volver |
| `timeScale()` | 0,25 – 3 | ×1,25 | Velocidad de toda una timeline sin tocar cada duración |
| posición en timeline | `"<"`, `">"`, `"-=0.3"`, `"+=0.2"` | 0,05 | Cuándo entra cada paso. `"-=0.3"` = se superpone 0,3 s con el anterior |

Propiedades que conviene animar: `x`, `y`, `xPercent`, `yPercent`, `scale`, `rotation`, `opacity` (o `autoAlpha`, que además oculta), `clipPath`. Nunca `width`, `height`, `top`, `left`.

### Curvas (`ease`)

De más suave a más marcada, todas en versión `.out` (frena al llegar):

`none` → `sine` → `power1` → `power2` → `power3` → `power4` → `expo` → `circ`

- **`.out`**: entra rápido y frena. Para entradas. La normal.
- **`.in`**: arranca lento y sale disparado. Para salidas.
- **`.inOut`**: lento, rápido, lento. Para cosas que van de A a B en pantalla.
- **`back.out(1.7)`**: se pasa y vuelve. El número es cuánto se pasa.
- **`elastic.out(1, 0.3)`**: rebota. Primer número fuerza, segundo frecuencia.
- Equivalente CSS de `cubic-bezier(.16, 1, .3, 1)`: muy parecido a `expo.out`. Con el plugin `CustomEase` se usa la curva exacta.

“Más suave” = un escalón a la derecha en la lista o más `duration`. “Más seco” = un escalón a la izquierda o menos `duration`.

### ScrollTrigger

| Palanca | Valores | Qué hace |
|---|---|---|
| `start` | `"top 80%"` | Empieza cuando el **borde de arriba del elemento** toca el **80 % de la pantalla**. Bajar el % = empieza antes |
| `end` | `"bottom top"`, `"+=1500"` | Cuándo termina. `+=1500` = dura 1500 px de scroll |
| `scrub` | `true` · 0,3 – 2 | Atado al scroll. Un número = segundos que tarda en alcanzarlo (suaviza) |
| `pin` | sí / no | Fija la sección mientras dura |
| `pinSpacing` | sí / no | Si agrega espacio para el pin |
| `snap` | 0 – 1, arreglo, `"labels"` | Encaja en puntos al soltar el scroll |
| `toggleActions` | `"play none none reverse"` | Qué hace al entrar, salir, volver a entrar y volver a salir |
| `markers` | sí / no | Marcas de depuración. Solo en desarrollo |

“Que dure más el scroll” = `end` más largo. “Que arranque antes” = `start` con % más alto (`"top 90%"`).

---

## 5. CSS (y Motion / Framer Motion)

| Palanca | Rango | Qué hace |
|---|---|---|
| `transition-duration` | 150 – 900 ms | Micro 150 – 250 · entradas 600 – 900 |
| `transition-timing-function` | `cubic-bezier(x1, y1, x2, y2)` | Curva. Subir `y1` = arranque más fuerte |
| `transition-delay` | 0 – 500 ms | Desfase |
| `translate` de entrada | 8 – 48 px | Cuánto recorre al aparecer |

**Motion (React):** `transition={{ duration, delay, ease }}` igual que arriba, o resorte:

| Palanca | Rango | Paso | Qué hace |
|---|---|---|---|
| `stiffness` | 50 – 500 | 25 | Fuerza. Más = más rápido |
| `damping` | 5 – 50 | 2 | Freno. Menos = rebota más |
| `mass` | 0,5 – 3 | 0,25 | Peso. Más = más lento y pesado |
| `bounce` + `duration` | 0 – 1 / s | 0,1 | Forma simple de definir un resorte |

---

## 6. Lenis (scroll suave)

Solo si el proyecto lo aprobó (el portfolio no lo usa).

| Palanca | Rango | Qué hace |
|---|---|---|
| `lerp` | 0,05 – 0,2 | Suavidad. Menos = más suave y más lento en llegar |
| `duration` | 0,8 – 2 | Alternativa a `lerp` |
| `wheelMultiplier` | 0,5 – 2 | Cuánto avanza cada ruedita |
| `smoothWheel` | sí / no | Desactiva el suavizado |

---

## 7. El archivo de config

Toda palanca que se ajusta a ojo vive en un solo archivo, con el nombre de la sección 2, comentario de rango y el valor aprobado.

```ts
// src/escena/cubo.config.ts
export const cubo = {
  material: {
    metalness: 0.75,        // 0–1
    roughness: 0.28,        // 0–1
    envMapIntensity: 1,     // 0–3
  },
  respiracion: {
    escalaMin: 0.55,        // 0–1, tamaño mínimo de cada pieza
    periodo: 3,             // s
    amplitudGlobal: 0.035,  // fracción del cubo
    periodoGlobal: 5,       // s
  },
  apertura: {
    distancia: [2, 3],      // veces la distancia al centro
    scrub: 1,               // s, true = pegado al scroll
  },
} as const;
```

Así “subile 0,1 al roughness del cubo” es un cambio de una línea, y vos también lo encontrás.

### Palancas en pantalla (para probar sin pedir)

Un panel de sliders en desarrollo que lee y escribe ese mismo objeto. Mirás, ajustás, y le pasás el número final a Claude (o lo copiás vos al archivo).

| Stack | Panel | Por qué |
|---|---|---|
| Three.js sin React (Astro, vanilla) | **lil-gui** | El que usan los ejemplos de three. Liviano |
| React Three Fiber | **Leva** | Hecho por pmndrs para R3F. `useControls` en una línea |
| Animaciones con timeline larga | **Theatre.js** | Editor visual de keyframes. Solo si la secuencia lo justifica |

Reglas: el panel se carga solo en desarrollo (por ejemplo `?controles` en la URL), nunca en producción, y es una dependencia nueva: se pide permiso antes de instalarla.

---

## 8. Ejemplos de pedidos

- “Al material del cubo subile 0,15 de metalness y bajale 0,1 de roughness.”
- “`luz.principal.intensity` ×1,5 y movela 1 hacia la izquierda en x.”
- “La entrada de los títulos de S02: `duration` a 0,7 y `stagger` +0,04.”
- “La apertura del cubo que arranque antes: `start` a `top 90%`.”
- “`ease` de las entradas un escalón más suave.”
- “`camara.fov` −5, que se vea más tele.”
- “Bloom: `luminanceThreshold` a 0,8 para que brille solo el núcleo.”

---

## 9. Palancas de este proyecto (portfolio)

Archivo: **`src/config/controles.ts`**, con tres objetos: `cubo`, `escena` y `ui`. Es el único lugar de estos números: el 3D los lee directo y el CSS los recibe como variables (`--fondo`, `--ui-*`). Los colores de interfaz y la tipografía siguen en `src/styles/tokens.css`. Valores aprobados en `DESIGN-SPEC.md`.

Unidades del archivo: ángulos en grados, tiempos en segundos (como GSAP). El código los convierte.

### `cubo`

| Palanca | Valor | Qué controla |
|---|---|---|
| `cubo.piezas.cantidad.computadora` / `.celular` | 8 / 8 | Piezas por lado (512). La pared de S03 (columnas × filas) tiene que entrar en lado³ |
| `cubo.piezas.segmentosBisel.computadora` / `.celular` | 2 / 1 | Curvatura del bisel. Más = más polígonos y reflejos más limpios |
| `cubo.piezas.bisel` | 0,14 | Bisel, fracción del lado de la pieza |
| `cubo.piezas.tamano` | 0,97 | Tamaño de la pieza en su espacio. 1 = se tocan; 0,97 = solo se ve el corte |
| `cubo.material.metalness` | 0,85 | Metal de las piezas (0 = plástico) |
| `cubo.material.roughness` | 0,34 | Brillo de las piezas (0 = espejo) |
| `cubo.material.envMapIntensity` | 3 | Reflejos del estudio en las piezas |
| `cubo.material.ior` / `.iridescence` / `.anisotropy` | 1,65 / 0 / 0 | Reflejo, tornasolado y reflejo estirado (solo computadora). Sobre grafito, el tornasolado deja chispas rojas y el reflejo estirado, manchones blancos |
| `cubo.material.color` | `#3b4245` | Grafito |
| `cubo.material.filo.color` / `.fuerza` / `.ancho` | `#dfe8e6` / 0,55 / 0,985 | Filo claro en los biseles: color, cuánto se aclara y qué tan ancho |
| `cubo.material.sombra.porCapa` / `.minima` | 0,22 / 0,35 | Oclusión entre piezas: cuánto oscurece cada capa hacia adentro y el piso |
| `cubo.material.variacionRugosidad` | 0,3 | Diferencia de rugosidad entre piezas |
| `cubo.material.rugosidadMinima` / `.tope` | 0,24 / 3 | Piso de la rugosidad y brillo máximo de cada píxel del cubo: sin ellos, el metal destella en puntos de colores |
| `cubo.nucleo.color` | `#36dcc0` | Acento en las piezas de adentro |
| `cubo.nucleo.luz.color` | `#d138dc` | Color de la luz del centro |
| `cubo.nucleo.luz.intensity` | 25 | Luz del centro con el cubo armado. En la pared manda `cubo.pared.luz` |
| `cubo.respiracion.relieve.amplitud` | 0,3 | Afuera: cuánto entra y sale cada pieza de su cara, en fracción de su lado |
| `cubo.respiracion.relieve.periodo` | [3, 7] s | Ciclo de cada pieza, al azar entre los dos |
| `cubo.respiracion.relieve.desorden` | 0,7 | Diferencia de amplitud entre piezas. 1 = algunas casi quietas |
| `cubo.respiracion.escalaAdentro` | 0,8 | Adentro (S02 a S04): tamaño de las piezas, para dejar aire en el pasillo |
| `cubo.respiracion.escalaMin` | 0,6 | Adentro: tamaño mínimo de cada pieza al respirar |
| `cubo.respiracion.periodo` | 6,5 s | Ciclo de la onda desde el centro |
| `cubo.respiracion.amplitudGlobal` | 0 | Cuánto se expande el cubo entero. Con las piezas casi pegadas, más de 0 las encima |
| `cubo.respiracion.periodoGlobal` | 4,83 s | Ciclo del cubo entero |
| `cubo.entrada.duration` / `.stagger` | 1,2 s / 0,6 s | Entrada de S01, del centro al borde |
| `cubo.arrastre.inclinacionMax` | 63° | Tope de giro vertical |
| `cubo.arrastre.giroSolo` | 6,45 °/s | Giro sin nadie tocando |
| `cubo.arrastre.sensibilidad` | 0,052 °/px | Cuánto gira por píxel arrastrado |
| `cubo.arrastre.inercia` | 0,95 | Cuánto desliza al soltar |
| `cubo.respiracion.ritmoEnfoque` | 0,5 | Velocidad de la respiración en S02 (0,5 = la mitad) |
| `cubo.respiracion.cambioRitmo` | 1,2 s | Cuánto tarda en pasar de un ritmo al otro |
| `cubo.recorrido.suavizado` | 1,4 s | Cuánto tarda el cubo en alcanzar al scroll, arrancando y frenando de a poco. Más = más suave |
| `cubo.recorrido.ease` | `'power2.inOut'` | Curva de cada tramo (ease-in-out). `'sine.inOut'` más pareja |
| `cubo.clic.duration` / `.ease` | 1,8 s / `'power2.inOut'` | Viaje hasta S02 al hacer clic en el cubo armado |
| `cubo.recorrido.enfoque` / `.deja` | [0,85, 0,05] / [0,1, 0,9] | Tramos en pantallas: el cubo se achica y se calma hacia S02; la pared viaja al lugar de S04 al salir de S03 |
| `cubo.recorrido.contacto` | [0,8, 0,1] | Llegada a S05: el núcleo se enciende más |
| `cubo.armado.capas` | 5 | Capas en que se arma el cubo en S04, una por paso |
| `cubo.nucleo.luz.extraContacto` / `cubo.nebulosa.intensidadContacto` | 1,2 / 0,6 | Núcleo más encendido en S05 |
| `cubo.respiracion.ritmoContacto` | 1,8 | Respiración con el cursor sobre el botón de S05 |
| `cubo.enfoque.escala` | 0,7 | Tamaño del cubo en S02 y S03. Vuelve a 1 al armarse en S04 |
| `cubo.pared.columnas` / `.filas` | 32 × 18 / 16 × 8 | Pared de S03 en computadora y celular. Capas = piezas ÷ (columnas × filas): 3 y 4 |
| `cubo.pared.largo` | 4,4 pantallas | Lo que dura S03 fija (`--pared-largo`) |
| `cubo.pared.anchoMax.computadora` / `.celular` | 0,46 / 0,9 | Ancho máximo de la pared, en fracción de la ventana. Pegada a la derecha en computadora |
| `cubo.pared.fases.aplanar` / `.girar` / `.cerrar` | [0,03, 0,36] / [0,3, 0,62] / [0,64, 0,84] | Fases según el avance de S03 fija |
| `cubo.pared.aplanar.distancia` / `.azar` / `.tramo` / `.alcance` | 0,4 / 0,2 / 0,4 / 1,25 | Retardo de cada pieza al aplanarse: por distancia al centro, al azar, y lo que tarda |
| `cubo.pared.aplanar.arco` / `.vuelta` | [0,6, 2] / 2,4 rad | Salto hacia la cámara y giro de costado en el viaje (sin movimiento reducido) |
| `cubo.pared.girar.distancia` / `.azar` / `.tramo` / `.ancho` / `.alto` / `.alcance` | 0,6 / 0,12 / 0,28 / 1,6 / 0,9 / 1,85 | Giro que muestra la imagen, del centro hacia afuera en óvalo |
| `cubo.pared.relleno` / `.separacionCapas` / `.achicarAtras` | [0,8, 1,04] / [1,05, 2,65] / 0,55 | Tamaño de cada pieza en su celda, distancia entre capas (abierta y cerrada) y achicado de las de atrás |
| `cubo.pared.luz.detras` / `.intensidad` / `.intensidadCerrada` | 1,2 / 22 / 6 | Núcleo detrás de la pared, como contraluz |
| `cubo.pared.imagen.brillo` / `.fiel` / `.techo` | 0,06 / 1 / 0,75 | Luz de la pieza sumada a la imagen, compensación del mapeo de tono y brillo máximo (más de 0,77 hace brillar los blancos con el bloom) |
| `cubo.pared.video.desde` | 0,5 | Cuánto tiene que estar formada la pared para que corra V01 |
| `cubo.cursor.radio` / `.profundidad` / `.firme` / `.cono` | 1,4 / 1,8 / 0,65 / 0,3 | Forma del cráter: ancho, hasta dónde llega, cuánto está abierto del todo y cuánto se angosta |
| `cubo.cursor.empuje` / `.salida` / `.achicar` / `.giro` | 1 / 0,45 / 0,85 / 110° | Cuánto se corren a los costados y hacia la cámara, se achican y giran las piezas del cráter |
| `cubo.orbita.radio` / `.velocidad` / `.variacion` / `.contrarias` | 1,6 / 0,9 rad/s / 0,6 / 0,35 | Giro alrededor del cursor: hasta dónde llega, qué tan rápido, cuánto varía entre piezas y cuántas giran al revés |
| `cubo.orbita.caos` / `.oleaje` / `.giroPropio` / `.retorno` | 0,45 / 0,15 / 1,2 / 1,4 s | Inclinación del eje de cada pieza, vaivén hacia el eje, giro sobre sí mismas y cuánto tardan en desandar |
| `cubo.carga.espera` / `.duracion` / `.contraer` | 0,25 s / 1,4 s / 0,22 | Mantener apretado: cuánto esperar, cuánto tarda en cargarse y cuánto se contrae |
| `cubo.carga.temblor` / `.luz` / `.expandir` / `.pico` / `.vuelta` | 1,6 / 1,5 / 0,55 / 0,18 / 1,6 s | Cargado: temblor y luz extra. Al soltar: cuánto estalla, cuándo llega al máximo y cuánto tarda en volver |
| `cubo.memoria.velocidad` / `.piezas` / `.distancia` / `.giro` / `.vuelta` | 0,06 / 0,3 / 0,45 / 35° / 4 s | Arrastre fuerte: qué cuenta como fuerte, cuántas piezas quedan corridas, cuánto y cuánto tardan en volver |
| `cubo.estela.referencia` / `.atraso` / `.desorden` / `.separar` | 2,5 / 0,35 / 0,7 / 0,1 | Scroll rápido: velocidad que cuenta como máxima, cuánto se atrasan las piezas y cuánto se separan |
| `cubo.arrastre.giroscopio.x` / `.y` / `.rango` / `.suavizado` | 14° / 9° / 25° / 0,08 | Celular: giro con el teléfono inclinado y cuánto hay que inclinarlo |
| `escena.luz.cursor.intensity` / `.adelante` / `.distance` / `.decay` | 3 / 3 / 10 / 1,6 | Luz que sigue al cursor, delante del cubo |
| `escena.luz.cursor.seguimiento` / `.fundido` | 0,1 / 0,6 s | Qué tan pegada sigue al cursor y cuánto tarda en aparecer |
| `escena.planos.proceso` / `.contacto` | elevación −0,1 / 0,01 · distancia 1 / 0,95 | Cámara de S04 (desde abajo) y S05 (de frente, más cerca) |
| `ui.cursor.tamano` / `.tamanoEnlace` / `.tamanoArrastre` / `.tamanoVer` / `.seguimiento` | 10 / 40 / 24 / 76 px / 0,28 | Cursor propio en cada estado y qué tan pegado sigue |
| `ui.cursor.esquinas.largo` / `.grosor` / `.margen` / `.apretado` | 10 / 1,5 / 8 / 2 px | Las 4 esquinas que enmarcan enlaces y botones: brazo, línea, aire alrededor y aire al apretar |
| `ui.cursor.esquinas.atraccion` / `.seguimiento` / `.maximo` | 0,12 / 0,22 / 480 px | Cuánto se corre el marco hacia el puntero, qué tan rápido viajan las esquinas y el tamaño máximo que se enmarca |
| `ui.transicion.duration` | 0,7 s | Paso del inicio a la página del proyecto |
| `cubo.ventana.activa` | true | Cursor sobre el cubo: ventana cuadrada que se abre de a poco. false = vuelve el cráter (`cubo.cursor`) |
| `cubo.ventana.radio` / `.orilla` / `.profundidad` / `.cono` | 0,7 / 0,2 / 1,3 / 0,35 | Medio lado de la ventana, marco que nunca se abre, hasta dónde llega y cuánto se angosta hacia adentro |
| `cubo.ventana.duracion` / `.suave` / `.capas` / `.reinicio` | 1,8 s / 0,25 / 0,45 / 0,6 | Cuánto tarda en abrirse del todo, qué tan escalonado, cuánto pesa la profundidad en el orden y cuánto se cierra al mover el cursor |
| `cubo.ventana.subida` / `.retorno` | 7 / 1,1 s | Qué tan rápido llega cada pieza cuando le toca y cuánto tarda en volver |
| `cubo.ventana.borde` / `.salida` / `.achicar` | 0,12 / 0,12 / 0,55 | Cuánto pasan el borde las piezas corridas, cuánto suben hacia la cámara y cuánto se achican |
| `cubo.orbita.activa` / `cubo.vibracion.conCursor` | false / false | Giro y temblor con el cursor. Apagados en la prueba de la ventana |
| `cubo.cursor.margen` | 0,9 | Distancia al borde, en unidades, a la que el cráter empieza a abrirse |
| `cubo.vibracion.alcance` / `.amplitud` / `.giro` | 3 / 0,03 / 4° | Temblor de las piezas al acercarse el cursor: desde dónde empieza, cuánto se corren y giran |
| `cubo.vibracion.frecuencia` / `.lejos` / `.suavizado` | 11 / 0,35 / 0,08 | Temblores por segundo, cuánto tiemblan las del lado opuesto, qué tan rápido sube y baja |
| `cubo.cursor.luz` | 1,6 | Cuánto se enciende el núcleo con el cursor encima |
| `cubo.nebulosa.intensidadCursor` / `.blanco` | 2,6 / 0,6 | Brillo extra con el cursor y cuánto se aclara a blanco lo más brillante |
| `cubo.chispas.cantidad` / `.tamano` / `.intensidad` | 30 / 0,06 / 1,6 | Puntos de luz adentro, visibles por la ventana |
| `cubo.chispas.subida` / `.vaiven` / `.blanco` | 0,12 / 0,06 / 0,55 | Velocidad, balanceo y centro blanco de las chispas |
| `escena.luz.principal.color` / `.position` | `#6c6156` / [2,5, 8, 6] | Luz principal, cálida apagada, arriba un poco a la derecha |
| `escena.niebla.color` | `#121616` | Color al que se funde lo lejano |
| `escena.post.bloom.intensity` / `.luminanceThreshold` / `.radius` | 0,12 / 1 / 0,4 | Resplandor de lo que brilla (solo computadora) |
| `escena.post.vineta.offset` / `.darkness` | 1 / 1,3 | Bordes oscuros |
| `escena.post.grano.opacity` | 0,18 | Grano de película; quieto, no cambia |
| `escena.grilla.celda` / `.grosor` / `.opacidad` | 64 px / 1 px / 0,07 | Grilla del fondo |
| `escena.grilla.activa` | false | Grilla del fondo alrededor del cursor. Apagada en la prueba del cursor de esquinas |
| `escena.grilla.radio` / `.borde` / `.seguimiento` | 280 px / 0,65 / 0,12 | Círculo alrededor del cursor y cuánto lo sigue |
| `escena.grilla.fundido` / `.sobreCubo` | 0,5 s / 0,25 | Aparece o se va, y cuánto queda encima del cubo |
| `cubo.nebulosa.intensidad` | 0,35 | Brillo adentro del cubo armado. En la pared se apaga |
| `cubo.nebulosa.tamano` | 4,2 | Tamaño de la nebulosa |
| `cubo.nebulosa.velocidad` / `.escalaRuido` / `.contraste` | 0,04 / 2,4 / 0,55 | Movimiento y forma de las nubes |
| `cubo.material.clearcoat` / `.clearcoatRoughness` | 0,35 / 0,32 | Barniz encima del metal (solo computadora) |
| `cubo.material.cepillado` / `.variacionTono` | 1 / 0,07 | Marcas de cepillado y diferencia de tono entre piezas |

### `escena`

| Palanca | Valor | Qué controla |
|---|---|---|
| `escena.fondo.color` | `#07090a` | Fondo de la página, de la escena y de la niebla (`--fondo`) |
| `escena.fondo.piso.color` | `#050607` | Piso que recibe la sombra |
| `escena.luz.principal.intensity` | 2,6 | Luz cálida desde arriba a la izquierda |
| `escena.luz.principal.position` | [−5, 8, 6] | Desde dónde ilumina |
| `escena.luz.ambiente.intensity` | 0,12 | Relleno |
| `escena.luz.contraluz.intensity` | 1,2 | Contraluz frío que separa las aristas |
| `escena.luz.entorno.environmentIntensity` | 0,7 | Reflejos del estudio |
| `escena.luz.entorno.principal` / `.techo` / `.contraluz` / `.relleno` | 7 / 3 / 4 / 0,8 | Paneles de luz del estudio que se reflejan en el bisel |
| `escena.sombra.mapSize.computadora` / `.celular` | 1024 / 1024 | Nitidez de la sombra |
| `escena.camara.fov` | 35 | Lente |
| `escena.render.toneMapping` / `.toneMappingExposure` | ACESFilmic / 1 | Color y exposición |
| `escena.render.pixelRatioMax` | 1,5 | Tope de nitidez |
| `escena.niebla.near` / `.far` | 12 / 30 | Niebla |

### `ui`

| Palanca | Valor | Variable CSS | Qué controla |
|---|---|---|---|
| `ui.curva` | [0.16, 1, 0.3, 1] | `--ui-curva` | Curva de interfaz. En GSAP: `crearCurvaGsap()` |
| `ui.micro.duration` | 0,2 s | `--ui-micro` | Botones y control de movimiento |
| `ui.entrada.duration` | 0,6 s | `--ui-entrada` | Cada línea de texto |
| `ui.entrada.delay` | 0,4 s | `--ui-entrada-delay` | Espera antes de la primera línea |
| `ui.entrada.stagger` | 0,067 s | `--ui-entrada-stagger` | Desfase entre líneas |
| `ui.entrada.y` | 24 px | `--ui-entrada-y` | Recorrido de las entradas |
| `ui.revelar.linea.desde` / `.recorrido` | `0.95` / `0.45` | 0–1 / 0,1–1 pantallas | Cada línea empieza a aparecer cuando su borde toca esa fracción de la pantalla y tarda ese scroll en verse entera. Van en orden, de arriba hacia abajo |
| `ui.revelar.y` / `.solapamiento` | 24 px / 0,55 | — | Recorrido y cuánto se pisa una línea con la siguiente |
| `ui.revelar.ease` / `.scrub` | `'power2.inOut'` / 0,6 s | — | Curva de cada línea y cuánto tarda en alcanzar al scroll |
| `ui.revelar.pasos.inicio` / `.fin` | `'top top'` / `'bottom bottom'` | — | Pasos de S04: entran mientras la escena está fija. El cubo arma sus capas en el mismo tramo |
| `ui.lectura.largo` | 2,6 pantallas | 2–4 | Lo que mide S02 (`--lectura-largo`). Más = el texto sube más lento |
| `ui.lectura.fundido` | 0,3 | 0,1–0,45 | Fracción de la ventana de lectura que se funde arriba y abajo |
| `ui.lectura.altoCelular` | 0,5 pantallas | 0,35–0,65 | Alto de la ventana del texto de S02 en el celular |
| `ui.lectura.luz` | 0,12 | 0,05–0,3 | Lo que tarda en encenderse la franja de cada idea de S02 al llegar al centro, en fracción de la subida |
| `ui.enlace.duration` | 0,25 s | `--ui-enlace` | Subrayado de los enlaces |
| `ui.boton.flechaX` | 6 px | `--ui-boton-flecha-x` | Avance de la flecha del botón |
