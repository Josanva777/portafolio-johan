// Lee public/modelo/johan.bin: cabecera JSON + buffers comprimidos con meshopt.
// Lo genera el taller de modelado (exportar.mjs); unidades en centímetros.
import { BufferAttribute, BufferGeometry } from "three";
import { MeshoptDecoder } from "meshoptimizer/decoder";

type Trozo = [inicio: number, largo: number];

interface CabeceraParte {
  v: number;
  i: number;
  cen: [number, number, number];
  esc: number;
  p: Trozo;
  n: Trozo;
  x: Trozo;
  c?: Trozo;
  u?: Trozo;
}

interface CabeceraHebra {
  n: number;
  d: Trozo;
}

interface CabeceraAlambre {
  v: number;
  i: number;
  esc: number;
  /** Dónde empieza cada parte dentro del índice. */
  grupos: [nombre: string, desde: number][];
  p: Trozo;
  x: Trozo;
}

interface Topo {
  /** Punto sobre la piel y hacia dónde mira. */
  p: [number, number, number];
  n: [number, number, number];
}

interface Argolla {
  p: [number, number, number];
  eje: [number, number, number];
  r: number;
}

export interface Aretes {
  gema: Topo;
  argolla: Argolla;
}

interface Cabecera {
  aretes: Aretes;
  partes: Record<Parte, CabeceraParte>;
  hebras: Record<Hebra, CabeceraHebra>;
  alambre: CabeceraAlambre;
  rasgos: CabeceraAlambre;
}

export const PARTE = {
  CABEZA: "cabeza",
  CAMISETA: "Camiseta",
  CUELLO: "CuelloCamisa",
  BRAZO_IZQUIERDO: "BrazoI",
  BRAZO_DERECHO: "BrazoD",
} as const;
export type Parte = (typeof PARTE)[keyof typeof PARTE];

export const HEBRA = { PELO: "pelo", RAPADO: "rapado", BARBA: "barba", CEJA: "ceja", PESTANA: "pestana" } as const;
export type Hebra = (typeof HEBRA)[keyof typeof HEBRA];

export interface Modelo {
  partes: Record<Parte, BufferGeometry>;
  /** 16 floats por hebra: 4 puntos Bézier + radio, semilla, tono y oclusión. */
  hebras: Record<Hebra, Float32Array>;
  aretes: Aretes;
  /** Aristas para la vista de rayos X. */
  alambre: BufferGeometry;
  /** Contornos medidos de ojos, cejas, nariz, labios y rostro. */
  rasgos: BufferGeometry;
}

const PESO_APROXIMADO = 1_498_288;

async function descargar(url: string, senal: AbortSignal, alAvanzar: (parte: number) => void) {
  const respuesta = await fetch(url, { signal: senal });
  if (!respuesta.ok || !respuesta.body) throw new Error(`No se pudo cargar ${url}: ${respuesta.status}`);
  const lector = respuesta.body.getReader();
  const trozos: Uint8Array[] = [];
  let recibido = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    trozos.push(value);
    recibido += value.length;
    alAvanzar(Math.min(1, recibido / PESO_APROXIMADO));
  }
  const todo = new Uint8Array(recibido);
  let posicion = 0;
  for (const trozo of trozos) {
    todo.set(trozo, posicion);
    posicion += trozo.length;
  }
  return todo;
}

/** Entre una pieza y otra le da un respiro a la página: descomprimir todo de corrido la dejaba sin responder. */
export async function cargarModelo(url: string, senal: AbortSignal, alAvanzar: (parte: number) => void, respiro = async () => {}): Promise<Modelo> {
  const [bytes] = await Promise.all([descargar(url, senal, alAvanzar), MeshoptDecoder.ready]);
  const largoCabecera = new DataView(bytes.buffer).getUint32(0, true);
  const cabecera = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + largoCabecera))) as Cabecera;
  const base = 4 + largoCabecera;
  const ver = ([inicio, largo]: Trozo) => bytes.subarray(base + inicio, base + inicio + largo);
  const vertices = (trozo: Trozo, cantidad: number, paso: number) => {
    const destino = new Uint8Array(cantidad * paso);
    MeshoptDecoder.decodeVertexBuffer(destino, cantidad, paso, ver(trozo));
    return destino.buffer;
  };

  const parte = (c: CabeceraParte) => {
    const crudo = new Int16Array(vertices(c.p, c.v, 8));
    const posicion = new Float32Array(c.v * 3);
    const oclusion = new Float32Array(c.v);
    for (let i = 0; i < c.v; i++) {
      for (let k = 0; k < 3; k++) posicion[i * 3 + k] = (crudo[i * 4 + k] / 32767) * c.esc + c.cen[k];
      oclusion[i] = crudo[i * 4 + 3] / 32767;
    }
    const indices = new Uint32Array(c.i);
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer), c.i, 4, ver(c.x));
    const geometria = new BufferGeometry();
    geometria.setAttribute("position", new BufferAttribute(posicion, 3));
    geometria.setAttribute("normal", new BufferAttribute(new Int8Array(vertices(c.n, c.v, 4)), 4, true));
    geometria.setAttribute("aAo", new BufferAttribute(oclusion, 1));
    if (c.c) geometria.setAttribute("aCol", new BufferAttribute(new Uint8Array(vertices(c.c, c.v, 4)), 4, true));
    if (c.u) geometria.setAttribute("aUv", new BufferAttribute(new Int16Array(vertices(c.u, c.v, 4)), 2, true));
    geometria.setIndex(new BufferAttribute(indices, 1));
    return geometria;
  };

  const hebra = ({ n, d }: CabeceraHebra) => {
    const datos = new DataView(vertices(d, n, 20));
    const salida = new Float32Array(n * 16);
    for (let i = 0; i < n; i++) {
      const de = i * 20;
      const a = i * 16;
      const escala = (datos.getUint8(de + 15) / 255) * 8;
      for (let k = 0; k < 3; k++) salida[a + k] = (datos.getInt16(de + k * 2, true) / 32767) * 40;
      for (let k = 3; k < 12; k++) salida[a + k] = salida[a + (k % 3)] + (datos.getInt8(de + 3 + k) / 127) * escala;
      salida[a + 12] = (datos.getUint8(de + 16) / 255) * 0.1;
      for (let k = 13; k < 16; k++) salida[a + k] = datos.getUint8(de + 4 + k) / 255;
    }
    return salida;
  };

  const aristas = (w: CabeceraAlambre) => {
    const puntos = new Int16Array(vertices(w.p, w.v, 8));
    const indices = new Uint32Array(w.i);
    MeshoptDecoder.decodeIndexSequence(new Uint8Array(indices.buffer), w.i, 4, ver(w.x));
    const posicion = new Float32Array(w.v * 3);
    const semilla = new Float32Array(w.v);
    for (let i = 0; i < w.v; i++) {
      for (let k = 0; k < 3; k++) posicion[i * 3 + k] = (puntos[i * 4 + k] / 32767) * w.esc;
      semilla[i] = puntos[i * 4 + 3] / 32767;
    }
    // Solo la cabeza gira: el resto del cuerpo es rígido.
    const rigidoDesde = w.grupos.find(([nombre]) => nombre === PARTE.CAMISETA)?.[1] ?? w.i;
    const gira = new Float32Array(w.v);
    for (let i = 0; i < rigidoDesde; i++) gira[indices[i]] = 1;
    const geometria = new BufferGeometry();
    geometria.setAttribute("position", new BufferAttribute(posicion, 3));
    geometria.setAttribute("aGira", new BufferAttribute(gira, 1));
    geometria.setAttribute("aSemilla", new BufferAttribute(semilla, 1));
    geometria.setIndex(new BufferAttribute(indices, 1));
    return geometria;
  };

  const porPiezas = async <Clave extends string, Entrada, Salida>(lista: Record<Clave, Entrada>, hacer: (pieza: Entrada) => Salida) => {
    const hechas = {} as Record<Clave, Salida>;
    for (const nombre of Object.keys(lista) as Clave[]) {
      hechas[nombre] = hacer(lista[nombre]);
      await respiro();
    }
    return hechas;
  };

  return {
    partes: await porPiezas(cabecera.partes, parte),
    hebras: await porPiezas(cabecera.hebras, hebra),
    aretes: cabecera.aretes,
    alambre: aristas(cabecera.alambre),
    rasgos: aristas(cabecera.rasgos),
  };
}
