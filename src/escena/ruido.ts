/**
 * Textura de ruido de nubes, calculada una sola vez al cargar: las nebulosas del universo y el humo
 * detrás del texto la leen en lugar de calcular ruido en cada píxel de cada cuadro.
 * Se repite sin costuras (RepeatWrapping): el ruido es periódico en los dos ejes.
 */
import { DataTexture, LinearFilter, NoColorSpace, RedFormat, RepeatWrapping, UnsignedByteType } from 'three';

const LADO = 256;
/** Celdas de la primera capa; cada capa siguiente tiene el doble. */
const CELDAS = 4;
const CAPAS = 5;

/** Número al azar fijo por punto de la grilla, que se repite cada `periodo` celdas. */
function azar(x: number, y: number, periodo: number, capa: number): number {
  const px = ((x % periodo) + periodo) % periodo;
  const py = ((y % periodo) + periodo) % periodo;
  let h = Math.imul(px, 374761393) ^ Math.imul(py, 668265263) ^ Math.imul(capa + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const suave = (t: number): number => t * t * (3 - 2 * t);

function ruidoPeriodico(u: number, v: number, periodo: number, capa: number): number {
  const x = u * periodo;
  const y = v * periodo;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = suave(x - x0);
  const fy = suave(y - y0);
  const a = azar(x0, y0, periodo, capa);
  const b = azar(x0 + 1, y0, periodo, capa);
  const c = azar(x0, y0 + 1, periodo, capa);
  const d = azar(x0 + 1, y0 + 1, periodo, capa);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

let compartida: DataTexture | null = null;
let usos = 0;

/** La textura compartida. Cada `pedirRuido` va con un `soltarRuido`. */
export function pedirRuido(): DataTexture {
  if (!compartida) {
    const datos = new Uint8Array(LADO * LADO);
    for (let fila = 0; fila < LADO; fila++) {
      for (let columna = 0; columna < LADO; columna++) {
        let valor = 0;
        let peso = 0.5;
        let total = 0;
        for (let capa = 0; capa < CAPAS; capa++) {
          valor += peso * ruidoPeriodico(columna / LADO, fila / LADO, CELDAS << capa, capa);
          total += peso;
          peso *= 0.5;
        }
        datos[fila * LADO + columna] = Math.round((valor / total) * 255);
      }
    }
    compartida = new DataTexture(datos, LADO, LADO, RedFormat, UnsignedByteType);
    compartida.wrapS = RepeatWrapping;
    compartida.wrapT = RepeatWrapping;
    compartida.magFilter = LinearFilter;
    compartida.minFilter = LinearFilter;
    compartida.colorSpace = NoColorSpace;
    compartida.needsUpdate = true;
  }
  usos++;
  return compartida;
}

export function soltarRuido(): void {
  usos = Math.max(0, usos - 1);
  if (usos === 0 && compartida) {
    compartida.dispose();
    compartida = null;
  }
}
