# Escenas: Damian Larocca

**Estado:** aprobado como base, se ajusta en el Gate P · **Gate B2:** 2026-12-17 (segunda versión, concepto “Cubo”)
**Arco:** un cubo entero → se abre, rodea la idea y muestra lo que tiene adentro → se vuelve a armar, pieza por pieza, junto al contacto.
**Picos:** S01 y S03. S05, más suave.

## Páginas

| Página | Ruta | Escenas |
|---|---|---|
| Inicio | `/` | S01 a S05 |
| Proyecto | `/proyectos/caudal` | P01 a P05. Cada proyecto nuevo repite esta estructura |

## Inicio

Un solo canvas fijo detrás de todo el inicio. El cubo es el mismo objeto en todas las escenas.

| ID | Escena | Ritmo | Qué hace el cubo | Técnica |
|---|---|---|---|---|
| S01 | Hero | Pico | Respira, se puede arrastrar y reacciona al cursor | Three.js |
| S02 | Enfoque | Calma | Se abre, va al centro y rodea el texto. Respira más lento | Three.js + GSAP ScrollTrigger |
| S03 | Proyectos | Pico | Viaja abierto hasta la miniatura de cada proyecto y la rodea, con la nebulosa detrás | Three.js + video + GSAP ScrollTrigger |
| S04 | Cómo trabajo | Calma | Se vuelve a armar por capas, una por paso | Three.js + GSAP ScrollTrigger |
| S05 | Contacto | Pico suave | Armado entero, núcleo encendido | Three.js |

**Prueba del Gate P:** S01, el paso por S02 y la apertura de S03 con la miniatura de Caudal (A01), con pausa, movimiento reducido y versión sin WebGL, en computadora y en un teléfono real.

---

## S01. Hero

> Etiqueta: Damian Larocca · Diseño y desarrollo web · Argentina
> **Sitios web con *experiencia inmersiva***
> Cada sitio que hago se arma pieza por pieza: la idea, las imágenes y el código.
> Botón: Escribime por WhatsApp

| Campo | Contenido |
|---|---|
| Qué entiende la visita | Quién es, qué hace y cómo contactarlo, sin bajar |
| Entrada, 0 a 1,2 s | Las piezas aparecen desde el centro hacia afuera, achicadas, y crecen hasta formar el cubo. Empieza a respirar |
| Entrada, 0,4 a 1,2 s | Entran la etiqueta, el titular y el texto, de a una línea |
| Cursor | Arrastrar gira el cubo con inercia. Sin arrastre, mover el mouse lo inclina un poco. Sobre el cubo armado se abre un cráter donde está el cursor: adentro se ven la nebulosa y chispas de luz que suben. Sobre el fondo aparece una grilla blanca tenue en un círculo alrededor del cursor. Un clic en el cubo baja hasta S02. Una luz sigue al cursor y hace correr los reflejos por los biseles; al acercarse, las piezas tiemblan. Mantener apretado el cubo lo contrae y lo carga; al soltar estalla y vuelve. Después de un arrastre fuerte, algunas piezas quedan corridas y vuelven solas |
| Dedo | Arrastrar en horizontal gira el cubo. El scroll vertical queda libre. Inclinar el teléfono lo gira un poco (en iPhone, con permiso al primer toque). Mantener apretado también lo carga |
| Si nadie lo usa | Gira solo, muy lento, y respira |
| Scroll | El texto sube normal. El cubo queda fijo en su lugar |
| Técnica | Three.js: 512 piezas (8 × 8 × 8) en una sola malla instanciada, con luz y sombra. CSS no puede hacer volumen ni luz |
| Celular | 343 piezas (7 × 7 × 7). Cubo arriba, texto abajo |
| Versión quieta | Cubo armado, sin respirar, y todo el texto |
| Sin WebGL | Imagen A02 del cubo |
| Assets | A02 |
| Peso máximo | 250 KB de JS comprimido en total (Three.js incluido), fuentes aparte |
| Lista cuando | Alguien que no conoce a Damian dice “hace sitios web” sin bajar, y el cubo va a 60 cuadros por segundo en computadora y a 30 o más en un celular de gama media |

## S02. Enfoque

> Etiqueta: Enfoque
> **Un sitio que se recorre, *no que se hojea***
> La mayoría de las webs muestran todo junto. Yo armo un recorrido: cada pantalla dice una sola cosa y el movimiento está para explicarla, no para adornarla.
>
> **Idea primero.** Antes de diseñar, la marca tiene que entrar en una frase.
> **Imágenes propias.** Dirijo y produzco las imágenes y los videos de cada escena.
> **Código liviano.** Uso la técnica más simple que logre la escena, para que cargue rápido en un celular.

- **Cubo:** al llegar, se abre y viaja al centro de la pantalla con una curva suave. Sus piezas rodean el texto sin taparlo. Respira más lento. Adentro, la nebulosa queda tenue para no restarle contraste al texto. (Cambio del 2026-12-18; antes solo respiraba más lento.)
- **Texto:** al centro, en las columnas 4 a 9. Entra de a una línea atado al scroll (fundido y 24 px hacia arriba): al bajar aparece, al subir se va. Ya está entero cuando la escena queda fija, una pantalla. Lo mismo en S03.
- **Versión quieta:** el cubo se funde y queda solo el texto.
- **Ancla:** `#enfoque`

## S03. Proyectos

> Etiqueta: Proyecto 01 · Marca ficticia
> **Caudal, *ríos que perdieron el rumbo***
> Clínica de flebología. Cómo hablar de várices con gente que llega con vergüenza o miedo, sin asustar ni prometer.
> Enlace: Ver el proyecto

| Campo | Contenido |
|---|---|
| Qué entiende la visita | Un caso de su trabajo, aclarado como ficticio |
| Scroll | El cubo llega abierto desde S02 y viaja, con ease-in-out, hasta el lugar de la miniatura. Las piezas la rodean, la nebulosa brilla detrás y la miniatura aparece en el centro. Al salir, se vuelve a armar. Con más proyectos, viaja de una miniatura a la otra |
| Cursor | V01 corre solo; con el cursor encima, la posición horizontal elige el momento del video. Clic en la miniatura abre la página del proyecto, y la miniatura crece hasta su lugar en la página nueva |
| Dedo | Tocar la miniatura abre el proyecto |
| Con un solo proyecto | Una apertura. La escena dura 150vh |
| Técnica | Three.js para el cubo y la miniatura como textura de video. GSAP ScrollTrigger maneja la apertura |
| Versión quieta | La miniatura A01, sin cubo alrededor |
| Assets | A01, V01 |
| Peso máximo | V01: 1,5 MB en computadora, 800 KB en celular. Se carga recién al acercarse a la escena |
| Lista cuando | La apertura va y vuelve con el scroll sin saltos, y ninguna pieza tapa el texto |
| Ancla | `#proyectos` |

## S04. Cómo trabajo

> Etiqueta: Proceso
> **Cada etapa se aprueba *antes de la siguiente***
> 1. **Estrategia.** Qué tiene que decir tu marca y a quién.
> 2. **Idea.** Te muestro conceptos y elegís uno.
> 3. **Guion y diseño.** Escenas, textos e imágenes, cerrados antes de programar.
> 4. **Prueba.** Ves el hero funcionando en tu teléfono antes de construir el resto.
> 5. **Desarrollo.** El sitio completo, rápido y con versión quieta para quien prefiere sin movimiento.

- **Cubo:** se vuelve a armar en cinco capas, de abajo hacia arriba. Cada paso que entra en pantalla agrega una capa. Es la idea en literal: el sitio se arma pieza por pieza.
- **Versión quieta:** cubo armado.
- **Ancla:** `#proceso`

## S05. Contacto

> Etiqueta: Contacto
> **Contame qué tiene que decir *tu marca***
> Escribime y vemos si un recorrido así le sirve a tu proyecto.
> Botón: Escribime por WhatsApp
> Enlaces: Instagram · LinkedIn
> Pie: © 2026 Damian Larocca · Los proyectos marcados como ficticios son de autor.

- **Cubo:** armado entero, con el núcleo más encendido. Al pasar el cursor por el botón, respira más rápido.
- **Enlaces:** según `BRIEF.md`. WhatsApp abre con el mensaje “Hola Damian, vi tu portfolio y tengo un proyecto”.
- **Ancla:** `#contacto`

---

## Página de proyecto: Caudal

Textos sacados del brief y la dirección creativa de Caudal que pasó Damian el 2026-12-17.

### P01. Cabecera

> Etiqueta: Proyecto 01
> **Caudal**
> Clínica de flebología · Buenos Aires · Marca ficticia
> “Las várices son ríos que perdieron el rumbo.”

- **Movimiento:** entra con el cubo abierto y la miniatura crece hasta ocupar la pantalla con el loop V01. Después, calma y lectura.

### P02. El problema

> **Mirar primero, explicar claro y *recién después tratar***
> Mucha gente llega a una consulta de várices con vergüenza o con miedo a una cirugía. Caudal tenía que hablarle con calma y precisión, sin frío clínico ni tono de spa, y sin prometer resultados.

### P03. La idea

> **Un delta que *dibuja una pierna***
> Al norte de Buenos Aires, el delta visto desde el aire se parece a la red de venas de una pierna. De ahí sale la idea. El agua sana es terracota y sube. La desviada es violeta, vuelve y se ensancha. Cada imagen lleva al lado su explicación literal.

- Pendiente: los conceptos descartados de Caudal, si Damian quiere mostrarlos.

### P04. Escenas

> **El desvío.** De la noche al amanecer, los ríos del delta forman una pierna. Cuenta que la sangre perdió el rumbo.
> **La mirada.** El cursor funciona como un ecodoppler: celeste lo que sube, rojo lo que vuelve. Cuenta que primero se mira.
> **El tratamiento.** La mañana se aclara y la sangre sigue por otro camino. Cuenta que hay un camino para tratarlo.

- Cada una con una captura en video. Pendientes hasta que Caudal pase su Gate P.

### P05. Decisiones técnicas y cierre

> **Cómo está hecho**
> Astro, Tailwind, GSAP y un shader propio para el agua.
> Todos los datos profesionales del sitio son ficticios.
> Botón: Escribime por WhatsApp

- Pendiente: la técnica de cada pico y por qué, y el enlace al sitio cuando esté publicado.

## Assets

| ID | Qué es | Escena | Archivo | Origen | Estado |
|---|---|---|---|---|---|
| A01 | Miniatura de Caudal: el hero con la lupa del ecodoppler, 16:9, 1600 × 900 | S03, P01, versión quieta | `public/proyectos/caudal/a01-miniatura.webp` (y `.jpg`) | Cuadro del segundo 12 de `docs/assets/originals/caudal-screen-01.mp4`, recortado para sacar la marca de agua del grabador | Listo, 89 KB |
| V01 | Loop del hero de Caudal, 5,9 s, sin sonido, 16:9. Va y vuelve (ida y reversa) para que el corte no se note | S03, P01 | `public/proyectos/caudal/v01-loop.mp4` (1280 × 720) y `v01-loop-celular.mp4` (854 × 480) | Segundos 9 a 11,9 del mismo original | Listo, 557 KB y 218 KB |
| A02 | Render quieto del cubo para la versión sin WebGL y para compartir en redes (1200 × 630) | S01, metadatos | `public/a02-cubo.jpg` | Se exporta del propio cubo | Pendiente |

- **Condición:** la grabación original tiene la marca de agua “Screen Recorder” abajo a la derecha. A01 y V01 la evitan recortando 254 px a la derecha y 143 px abajo. Si Damian graba de nuevo sin marca, se rehacen con el encuadre completo.
- Los originales no se publican.

No hay imágenes generadas con IA, así que no hace falta `PROMPTS.md`. Con tres assets alcanza esta tabla.
