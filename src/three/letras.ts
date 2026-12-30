// El nombre como geometría: contornos reales de Archivo Black extraídos de la fuente variable.
import {
  BufferAttribute,
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  type IUniform,
  ShapePath,
  type Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Comando = [tipo: string, ...puntos: number[]];

interface Letra {
  x: number;
  w: number;
  c: Comando[];
}

interface Palabra {
  ancho: number;
  letras: Letra[];
}

interface Estilo {
  mayuscula: number;
  palabras: Record<string, Palabra>;
}

export const ANCHO_LETRA = { ANCHA: "ancha", ALTA: "alta" } as const;
export type AnchoLetra = (typeof ANCHO_LETRA)[keyof typeof ANCHO_LETRA];
export type DatosLetras = Record<AnchoLetra, Estilo>;

export interface Rotulo {
  /** Medidas en em: se escala a centímetros al componer. */
  ancho: number;
  mayuscula: number;
  solida: BufferGeometry;
  /** Contorno, aristas y manijas Bézier para la vista de rayos X. */
  plano: BufferGeometry;
  nodos: BufferGeometry;
}

const PROFUNDIDAD = 0.07;

export function crearRotulo(datos: DatosLetras, estilo: AnchoLetra, texto: string): Rotulo {
  const { mayuscula, palabras } = datos[estilo];
  const { ancho, letras } = palabras[texto];
  const solidas: BufferGeometry[] = [];
  const lineas: number[] = [];
  const lineaLetra: number[] = [];
  const nodos: number[] = [];
  const nodoLetra: number[] = [];
  const desde = -ancho / 2;

  letras.forEach((letra, indice) => {
    const trazo = new ShapePath();
    const linea = (ax: number, ay: number, bx: number, by: number, za = PROFUNDIDAD, zb = za) => {
      lineas.push(ax + letra.x + desde, ay, za, bx + letra.x + desde, by, zb);
      lineaLetra.push(indice, indice);
    };
    const nodo = (x: number, y: number) => {
      nodos.push(x + letra.x + desde, y, PROFUNDIDAD);
      nodoLetra.push(indice);
    };
    let px = 0;
    let py = 0;
    for (const [tipo, ...p] of letra.c) {
      if (tipo === "M") trazo.moveTo(p[0], p[1]);
      else if (tipo === "L") trazo.lineTo(p[0], p[1]);
      else if (tipo === "Q") {
        trazo.quadraticCurveTo(p[0], p[1], p[2], p[3]);
        linea(px, py, p[0], p[1]);
        linea(p[0], p[1], p[2], p[3]);
        nodo(p[0], p[1]);
      }
      if (tipo === "Z") continue;
      [px, py] = p.slice(-2);
      nodo(px, py);
    }
    const contorno = (puntos: Vector2[]) => {
      puntos.forEach((a, i) => {
        const b = puntos[(i + 1) % puntos.length];
        linea(a.x, a.y, b.x, b.y);
        linea(a.x, a.y, b.x, b.y, 0);
      });
    };
    for (const sub of trazo.subPaths) contorno(sub.getPoints(8));
    const geometria = new ExtrudeGeometry(trazo.toShapes(), { depth: PROFUNDIDAD, bevelEnabled: false, curveSegments: 8 });
    geometria.translate(letra.x + desde, 0, 0);
    const n = geometria.getAttribute("position").count;
    geometria.setAttribute("aLetra", new BufferAttribute(new Float32Array(n).fill(indice), 1));
    solidas.push(geometria);
  });

  const plano = new BufferGeometry();
  plano.setAttribute("position", new Float32BufferAttribute(lineas, 3));
  plano.setAttribute("aLetra", new Float32BufferAttribute(lineaLetra, 1));
  const puntos = new BufferGeometry();
  puntos.setAttribute("position", new Float32BufferAttribute(nodos, 3));
  puntos.setAttribute("aLetra", new Float32BufferAttribute(nodoLetra, 1));
  return { ancho, mayuscula, solida: mergeGeometries(solidas), plano, nodos: puntos };
}

export interface UniformesEntrada extends Record<string, IUniform> {
  /** Segundos desde que se muestra la escena. */
  uReloj: IUniform<number>;
  /** Desde qué altura cae el apellido, medida en tamaños de letra: tiene que arrancar fuera de la pantalla. */
  uCaida: IUniform<number>;
}

/** Entrada de cada letra según el reloj: JOHAN sale de la pared; SÁNCHEZ cae sobre los brazos. */
export const ENTRADA = /* glsl */ `
  attribute float aLetra;
  uniform float uReloj, uCae, uCaida;
  vec3 entrar(vec3 p) {
    if (uCae < .5) {
      float e = clamp((uReloj - .15 - aLetra * .08) / 1.1, 0., 1.);
      p.z -= pow(1. - e, 4.) * .066; // arranca al ras de la pared
      return p;
    }
    float q = clamp((uReloj - .8 - aLetra * .075) / .8, 0., 1.), a = q / .6;
    p.y += a < 1. ? (1. - a * a) * uCaida : .05 * sin((q - .6) / .4 * 3.14159) * (1. - (q - .6) / .4);
    return p;
  }`;
