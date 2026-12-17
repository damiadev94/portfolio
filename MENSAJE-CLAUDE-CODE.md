Estás en la carpeta del portfolio de Damian Larocca. El concepto cambió de "Orden" (puntos 2D) a "Cubo" (piezas 3D). Gates A, B1, B2 y 0 (v2) aprobados.

ANTES: copiá a esta carpeta, desde la carpeta del proyecto que te pasó Damian, estos archivos actualizados (reemplazan a los tuyos):
CLAUDE.md, PROJECT-STATUS.md, .claude/rules/motion.md, docs/ (completa), prototipos/ (completa) y public/proyectos/caudal/ (completa).

LEÉ PRIMERO
- CLAUDE.md, PROJECT-STATUS.md (tabla "Dependencias"), .claude/rules/motion.md y prototipos/cubo.html (la referencia visual del cubo).

HACÉ (solo esto, es lo aprobado en el Gate 0 v2)
1. Desinstalá @fontsource-variable/archivo y @fontsource-variable/jetbrains-mono.
2. Instalá con versiones exactas: three@0.187.0, @fontsource-variable/funnel-display@5.3.1, @fontsource-variable/funnel-sans@5.3.1, @fontsource/instrument-serif@5.3.1, y como dependencia de desarrollo @types/three@0.187.0.
3. Borrá el código del hero de puntos (src/lib/puntos/ y lo que use la escena S01 vieja). Antes de borrar, listame qué archivos vas a sacar y esperá mi OK.
4. Actualizá src/styles/tokens.css con los colores y tipografías de docs/DESIGN-SPEC.md y creá la estructura vacía de src/escena/ que describe CLAUDE.md.
5. Dejá index.astro mostrando solo el texto de S01 con las fuentes nuevas, sin cubo todavía.

NO TOQUES
- docs/ ni los textos aprobados. No instales Tailwind, Lenis, React, agentes, skills ni plugins. No hagas commit ni publiques.

VERIFICÁ
- npm run dev muestra S01 con Funnel Display y la palabra en Instrument Serif itálica.
- npm run build pasa sin errores.
- package.json tiene las versiones exactas y ya no están Archivo ni JetBrains Mono.

FRENÁ ACÁ
- Actualizá PROJECT-STATUS.md (próxima acción: "S01: cubo en Three.js a partir de prototipos/cubo.html") y pasame un reporte corto: qué se instaló y desinstaló, qué se borró, qué verificaste y cualquier diferencia con este plan.
