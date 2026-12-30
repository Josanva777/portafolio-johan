// El interior: lo mismo que se ve en la superficie, pero mostrando cómo está hecho.
// Todo es aditivo sobre un plano azul noche; el resplandor lo pone el compositor de la lente.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  type IUniform,
  LineSegments,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import type { Modelo } from "./cargar";
import { PARED_Z } from "./estudio";
import { GIRO, MIRADA, PARPADO } from "./glsl";
import { ENTRADA, type Rotulo, type UniformesEntrada } from "./letras";
import { COLOCAR_OJO, enVentana, type UniformesPersonaje, VENTANA_I, verticeDeHebra } from "./materiales";
import { geometriaDeHebras, type Texturas } from "./personaje";

const LINEA = new Color("#9fd8ff");
const BRILLO = new Color("#e6f6ff");
const ACENTO = new Color("#ff4b3e");

interface Fuente {
  uniformes: Record<string, IUniform>;
  vertice: string;
  fragmento: string;
}

const luz = ({ uniformes, vertice, fragmento }: Fuente) =>
  new ShaderMaterial({
    uniforms: uniformes,
    vertexShader: vertice,
    fragmentShader: fragmento,
    blending: AdditiveBlending,
    side: DoubleSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });

const PROYECTAR = "gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);";

/** Cáscara translúcida: brilla en los bordes, como una placa de rayos X. */
function cascara(u: Record<string, IUniform>, conCabeza: boolean, fuerza: number) {
  return luz({
    uniformes: u,
    vertice: /* glsl */ `
      varying vec3 vN, vV; varying float vAlto; ${conCabeza ? `${GIRO} ${PARPADO}` : ""}
      void main() {
        vAlto = ${conCabeza ? "smoothstep(-17., -8., position.y)" : "1."};
        vec3 p = position, n = normal;
        ${conCabeza ? "p = girar(parpado(p), position.y); n = rotCabeza(position.y) * n;" : ""}
        vN = normalMatrix * n; vV = -(modelViewMatrix * vec4(p, 1.)).xyz;
        ${PROYECTAR}
      }`,
    fragmento: /* glsl */ `
      varying vec3 vN, vV; varying float vAlto; uniform vec3 cLinea; uniform float uCuerpo;
      void main() {
        float f = max(0., 1. - abs(dot(normalize(vN), normalize(vV)))); // sin max, pow() da NaN y los mipmaps lo agrandan
        gl_FragColor = vec4(cLinea * (pow(f, 2.6) * .62 + .02) * ${fuerza.toFixed(2)} * uCuerpo * mix(vAlto, 1., smoothstep(.3, 1., uCuerpo)), 1.);
      }`,
  });
}

/** Una capa del stack: placa con un dibujo distinto grabado encima. */
type Trazo = [x1: number, y1: number, x2: number, y2: number];

const caja = (x: number, y: number, w: number, h: number): Trazo[] => [
  [x, y, x + w, y],
  [x + w, y, x + w, y + h],
  [x + w, y + h, x, y + h],
  [x, y + h, x, y],
];

const elipse = (x: number, y: number, rx: number, ry: number, desde = 0, hasta = 1, pasos = 28): Trazo[] =>
  Array.from({ length: pasos }, (_, i) => {
    const a = (desde + ((hasta - desde) * i) / pasos) * Math.PI * 2;
    const b = (desde + ((hasta - desde) * (i + 1)) / pasos) * Math.PI * 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry, x + Math.cos(b) * rx, y + Math.sin(b) * ry];
  });

const DIBUJOS: Trazo[][] = [
  // Interfaz: una ventana con barra, menú y tarjetas
  [
    ...caja(-5, -3.4, 10, 6.8),
    [-5, 2.1, 5, 2.1],
    ...elipse(-4.4, 2.75, 0.2, 0.2, 0, 1, 12),
    ...elipse(-3.8, 2.75, 0.2, 0.2, 0, 1, 12),
    ...elipse(-3.2, 2.75, 0.2, 0.2, 0, 1, 12),
    [-2.6, -3.4, -2.6, 2.1],
    [-4.5, 1.4, -3.2, 1.4],
    [-4.5, 0.7, -3.5, 0.7],
    [-4.5, 0, -3.3, 0],
    ...caja(-2.1, -0.2, 6.6, 1.8),
    ...caja(-2.1, -2.9, 2, 2.2),
    ...caja(0.2, -2.9, 2, 2.2),
    ...caja(2.5, -2.9, 2, 2.2),
  ],
  // Lógica: rutas que entran, deciden y salen
  [
    ...caja(-5, -0.8, 2.2, 1.6),
    ...caja(-1.3, 1.5, 2.6, 1.6),
    ...caja(-1.3, -0.8, 2.6, 1.6),
    ...caja(-1.3, -3.1, 2.6, 1.6),
    ...caja(2.8, 0.4, 2.2, 1.6),
    ...caja(2.8, -2, 2.2, 1.6),
    [-2.8, 0, -1.3, 0],
    [-2, 0, -2, 2.3],
    [-2, 2.3, -1.3, 2.3],
    [-2, 0, -2, -2.3],
    [-2, -2.3, -1.3, -2.3],
    [1.3, 2.3, 2, 2.3],
    [2, 2.3, 2, 1.2],
    [1.3, 0, 2, 0],
    [2, 0, 2, 1.2],
    [2, 1.2, 2.8, 1.2],
    [1.3, -2.3, 2, -2.3],
    [2, -2.3, 2, -1.2],
    [2, -1.2, 2.8, -1.2],
  ],
  // Datos: una tabla relacionada con su almacén
  [
    ...caja(-5, -3.2, 5.4, 6.4),
    [-5, 2, 0.4, 2],
    [-5, 0.7, 0.4, 0.7],
    [-5, -0.6, 0.4, -0.6],
    [-5, -1.9, 0.4, -1.9],
    [-3.6, -3.2, -3.6, 3.2],
    [-1.6, -3.2, -1.6, 3.2],
    [0.4, 1.35, 1.4, 1.35],
    ...elipse(3.2, 2.2, 1.7, 0.6),
    ...elipse(3.2, 0.7, 1.7, 0.6, 0.5, 1),
    ...elipse(3.2, -0.8, 1.7, 0.6, 0.5, 1),
    ...elipse(3.2, -2.3, 1.7, 0.6, 0.5, 1),
    [1.5, 2.2, 1.5, -2.3],
    [4.9, 2.2, 4.9, -2.3],
  ],
  // IA y automatización: una red pequeña
  (() => {
    const capas = [
      [-4, [-2.2, 0, 2.2]],
      [-1.3, [-2.9, -1, 1, 2.9]],
      [1.4, [-2.9, -1, 1, 2.9]],
      [4.1, [-1.1, 1.1]],
    ] as [number, number[]][];
    const trazos: Trazo[] = [];
    capas.forEach(([x, ys], i) => {
      for (const y of ys) {
        trazos.push(...elipse(x, y, 0.36, 0.36, 0, 1, 14));
        const siguiente = capas[i + 1];
        if (siguiente) for (const y2 of siguiente[1]) trazos.push([x + 0.36, y, siguiente[0] - 0.36, y2]);
      }
    });
    return trazos;
  })(),
  // Nube y pruebas: la tubería que lleva cada cambio a producción
  [
    ...caja(-5, -0.9, 1.9, 1.8),
    ...caja(-2.2, -0.9, 1.9, 1.8),
    ...caja(0.6, -0.9, 1.9, 1.8),
    [-3.1, 0, -2.2, 0],
    [-0.3, 0, 0.6, 0],
    [2.5, 0, 3.1, 0],
    [-4.5, 0, -4.15, -0.35],
    [-4.15, -0.35, -3.6, 0.4],
    [-1.7, 0, -1.35, -0.35],
    [-1.35, -0.35, -0.8, 0.4],
    [1.1, 0, 1.45, -0.35],
    [1.45, -0.35, 2, 0.4],
    ...elipse(4.1, 0, 1, 1),
    ...elipse(4.1, 0, 0.45, 1, 0, 1, 20),
    [3.1, 0, 5.1, 0],
    [-5, 2.4, 5, 2.4],
    [-5, -2.4, 5, -2.4],
    [-5, 3, 1.4, 3],
    [-5, -3, 3, -3],
  ],
];

const PLACA = { ancho: 11.6, fondo: 8.2, alto: 0.55 } as const;

export interface Capa {
  grupo: Group;
  brillo: IUniform<number>;
}

function crearCapa(dibujo: Trazo[], tiempo: IUniform<number>, visible: IUniform<number>): Capa {
  const brillo = { value: 0.4 };
  const { ancho, fondo, alto } = PLACA;
  const [x, z] = [ancho / 2, fondo / 2];
  const puntos: number[] = [];
  const recorrido: number[] = [];
  dibujo.forEach(([x1, y1, x2, y2], i) => {
    puntos.push(x1, alto, -y1, x2, alto, -y2);
    recorrido.push(i / dibujo.length, (i + 1) / dibujo.length);
  });
  for (const y of [0, alto]) {
    for (const [a, b, c, d] of [[-x, -z, x, -z], [x, -z, x, z], [x, z, -x, z], [-x, z, -x, -z]]) {
      puntos.push(a, y, b, c, y, d);
      recorrido.push(-1, -1);
    }
  }
  for (const [a, b] of [[-x, -z], [x, -z], [x, z], [-x, z]]) {
    puntos.push(a, 0, b, a, alto, b);
    recorrido.push(-1, -1);
  }
  const lineas = new BufferGeometry();
  lineas.setAttribute("position", new Float32BufferAttribute(puntos, 3));
  lineas.setAttribute("aT", new Float32BufferAttribute(recorrido, 1));
  const u = { uBrillo: brillo, uTiempo: tiempo, uVisible: visible, cLinea: { value: LINEA }, cBrillo: { value: BRILLO }, cAcento: { value: ACENTO } };
  const trazo = new LineSegments(
    lineas,
    luz({
      uniformes: u,
      vertice: `attribute float aT; varying float vT; void main() { vT = aT; vec3 p = position; ${PROYECTAR} }`,
      fragmento: /* glsl */ `
        varying float vT; uniform float uBrillo, uTiempo, uVisible; uniform vec3 cLinea, cBrillo, cAcento;
        void main() {
          float pulso = vT < 0. ? 0. : exp(-pow((fract(vT - uTiempo * .22) - .5) * 9., 2.));
          vec3 c = mix(cLinea * .3, cBrillo * 1.15, uBrillo);
          gl_FragColor = vec4((c + cAcento * pulso * (.35 + 1.6 * uBrillo)) * uVisible, 1.);
        }`,
    }),
  );
  const cara = new Mesh(
    new PlaneGeometry(ancho, fondo).rotateX(-Math.PI / 2).translate(0, alto, 0),
    luz({
      uniformes: u,
      vertice: `varying vec2 vUv; void main() { vUv = uv; vec3 p = position; ${PROYECTAR} }`,
      fragmento: /* glsl */ `
        varying vec2 vUv; uniform float uBrillo, uVisible; uniform vec3 cLinea;
        void main() {
          vec2 q = abs(vUv - .5) * 2.;
          gl_FragColor = vec4(cLinea * (.012 + .05 * uBrillo + .05 * uBrillo * pow(max(q.x, q.y), 6.)) * uVisible, 1.);
        }`,
    }),
  );
  const grupo = new Group();
  grupo.add(cara, trazo);
  return { grupo, brillo };
}

/** Buses que llevan los datos del pecho a la cabeza y a los brazos. */
const BUSES: [number, number, number][][] = [
  [[-0.8, -22, -8], [-0.9, -17, -8.6], [-0.8, -11, -7.4], [-0.9, -4, -6.5], [-2.2, 3, -5.5], [-4.6, 8, -4], [-3.6, 12.2, -3]],
  [[0.8, -22, -8], [0.9, -17, -8.6], [0.8, -11, -7.4], [0.9, -4, -6.5], [2.2, 3, -5.5], [4.6, 8, -4], [3.6, 12.2, -3]],
  [[0, -22, -8.4], [0, -16, -9], [0, -10, -8], [0, -3, -7], [0, 4, -6.5], [0, 10, -6], [0, 13, -3]],
  [[-0.4, -4, -6.6], [-1.6, 0, -4.5], [-3.2, 2.7, -1.6], [-3.2, 2.7, 1]],
  [[0.4, -4, -6.6], [1.6, 0, -4.5], [3.2, 2.7, -1.6], [3.2, 2.7, 1]],
  [[-5.8, -25, -8], [-10.4, -22.3, -8.6], [-16.2, -22.2, -8.4], [-17.8, -29.1, -4.2], [-19.1, -38.5, 1.6], [-17.2, -42.5, 5.1], [-7.6, -41.5, 6], [0.8, -39.8, 4.8]],
  [[5.8, -25, -8], [10.4, -22.3, -8.6], [16.2, -22.2, -8.4], [17.8, -29.1, -4], [19.1, -38.5, 2.1], [17.4, -42.2, 6.6], [8, -40.5, 10.7], [-1.4, -38, 10.9], [-9.6, -34.7, 9.4], [-17.1, -31.4, 7.4]],
];

function crearBuses(u: UniformesPersonaje, tiempo: IUniform<number>, cuerpo: IUniform<number>) {
  const puntos: number[] = [];
  const datos: number[] = [];
  BUSES.forEach((bus, indice) => {
    const curva = new CatmullRomCurve3(bus.map(([x, y, z]) => new Vector3(x, y, z)));
    for (let hilo = -1; hilo <= 1; hilo++) {
      const lista = curva.getPoints(56);
      for (let i = 0; i < 56; i++) {
        for (const k of [i, i + 1]) {
          puntos.push(lista[k].x + hilo * 0.32, lista[k].y, lista[k].z + hilo * 0.12);
          datos.push(k / 56, indice * 0.37 + hilo * 0.21, indice < 5 ? 1 : 0);
        }
      }
    }
  });
  const geometria = new BufferGeometry();
  geometria.setAttribute("position", new Float32BufferAttribute(puntos, 3));
  geometria.setAttribute("aBus", new Float32BufferAttribute(datos, 3));
  return new LineSegments(
    geometria,
    luz({
      uniformes: { ...u, uTiempo: tiempo, uCuerpo: cuerpo, cLinea: { value: LINEA }, cAcento: { value: ACENTO } },
      vertice: /* glsl */ `
        attribute vec3 aBus; varying vec2 vBus; ${GIRO}
        void main() { vBus = aBus.xy; vec3 p = mix(position, girar(position, position.y), aBus.z); ${PROYECTAR} }`,
      fragmento: /* glsl */ `
        varying vec2 vBus; uniform float uTiempo, uCuerpo; uniform vec3 cLinea, cAcento;
        void main() {
          float c = fract(vBus.x * 1.4 - uTiempo * .32 + vBus.y);
          float pulso = exp(-pow((c - .5) * 11., 2.));
          gl_FragColor = vec4((cLinea * .16 + cAcento * pulso * 1.9) * uCuerpo, 1.);
        }`,
    }),
  );
}

function crearPlano(tiempo: IUniform<number>) {
  const material = new ShaderMaterial({
    uniforms: { uTiempo: tiempo, cFondo: { value: new Color("#040a14") }, cLinea: { value: LINEA } },
    vertexShader: "varying vec3 vMundo; void main() { vec4 m = modelMatrix * vec4(position, 1.); vMundo = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }",
    fragmentShader: /* glsl */ `
      varying vec3 vMundo; uniform vec3 cFondo, cLinea; uniform float uTiempo;
      float malla(vec2 p, float grosor) {
        vec2 d = abs(fract(p - .5) - .5) / fwidth(p);
        return 1. - min(min(d.x, d.y) / grosor, 1.);
      }
      void main() {
        float lejos = smoothstep(150., 20., length(vMundo.xy * vec2(1., 1.3) - vec2(0., -10.)));
        float barrido = exp(-pow((fract(uTiempo * .07) * 190. - 95. - vMundo.y) * .09, 2.));
        float fina = malla(vMundo.xy / 4., 1.), gruesa = malla(vMundo.xy / 20., 1.4);
        vec3 c = cFondo * (.75 + .9 * lejos) + cLinea * (fina * .022 + gruesa * .06) * (.25 + lejos) * (1. + barrido * 2.5);
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const plano = new Mesh(new PlaneGeometry(620, 420), material);
  plano.position.z = PARED_Z;
  plano.renderOrder = -10;
  return plano;
}

/** Contornos, nodos y manijas Bézier del rótulo. */
export function crearRotuloPlano(rotulo: Rotulo, entrada: UniformesEntrada, cae: boolean, densidad: IUniform<number>) {
  const u = { ...entrada, uCae: { value: cae ? 1 : 0 }, uDensidad: densidad, cLinea: { value: LINEA }, cBrillo: { value: BRILLO } };
  const grupo = new Group();
  const vertice = `${ENTRADA} void main() { vec3 p = entrar(position); ${PROYECTAR} }`;
  const relleno = new Mesh(rotulo.solida, luz({ uniformes: u, vertice, fragmento: `uniform vec3 cLinea; void main() { gl_FragColor = vec4(cLinea * ${cae ? ".05" : ".028"}, 1.); }` }));
  const contorno = new LineSegments(rotulo.plano, luz({ uniformes: u, vertice, fragmento: `uniform vec3 cBrillo; void main() { gl_FragColor = vec4(cBrillo * ${cae ? ".62" : ".36"}, 1.); }` }));
  const nodos = new Points(
    rotulo.nodos,
    luz({
      uniformes: u,
      vertice: `uniform float uDensidad; ${ENTRADA} void main() { vec3 p = entrar(position); ${PROYECTAR} gl_PointSize = 5. * uDensidad; }`,
      fragmento: "uniform vec3 cBrillo; void main() { vec2 q = abs(gl_PointCoord - .5); if (max(q.x, q.y) < .26) discard; gl_FragColor = vec4(cBrillo * .9, 1.); }",
    }),
  );
  const { ancho, mayuscula } = rotulo;
  const guias: number[] = [];
  for (const y of [0, mayuscula]) guias.push(-ancho, y, 0.035, ancho, y, 0.035);
  for (const x of [-ancho / 2, ancho / 2]) guias.push(x, -0.35, 0.035, x, mayuscula + 0.35, 0.035);
  const lineas = new BufferGeometry();
  lineas.setAttribute("position", new Float32BufferAttribute(guias, 3));
  const guia = new LineSegments(
    lineas,
    luz({ uniformes: u, vertice: `void main() { vec3 p = position; ${PROYECTAR} }`, fragmento: "uniform vec3 cLinea; void main() { gl_FragColor = vec4(cLinea * .16, 1.); }" }),
  );
  grupo.add(relleno, contorno, nodos, guia);
  grupo.traverse((o) => (o.frustumCulled = false));
  return grupo;
}

export function crearInterior(modelo: Modelo, texturas: Texturas, u: UniformesPersonaje, densidad: IUniform<number>, fraccion: number) {
  const tiempo = { value: 0 };
  const cuerpo = { value: 1 };
  const placas = { value: 1 };
  /** Alto de este cuadro en píxeles reales: puede ser menor que el de la superficie. */
  const alto = { value: 1080 };
  const comunes = { ...u, uCuerpo: cuerpo, uTiempo: tiempo, uDensidad: densidad, cLinea: { value: LINEA }, cBrillo: { value: BRILLO }, cAcento: { value: ACENTO } };
  const fondo = crearPlano(tiempo);
  const figura = new Group();
  const { partes, hebras, alambre, rasgos } = modelo;

  const piel = cascara(comunes, false, 0.8);
  const tela = cascara(comunes, false, 0.55);
  figura.add(
    new Mesh(partes.cabeza, cascara(comunes, true, 1)),
    new Mesh(partes.Camiseta, tela),
    new Mesh(partes.CuelloCamisa, tela),
    new Mesh(partes.BrazoI, piel),
    new Mesh(partes.BrazoD, piel),
  );

  // Alambre: la topología real con la que se midió la cara, con un barrido de escáner
  const nodosYLineas = {
    uniformes: comunes,
    vertice: /* glsl */ `
      attribute float aSemilla, aGira; varying float vBrillo; uniform float uTiempo, uDensidad, uCuerpo; ${GIRO} ${PARPADO}
      void main() {
        vec3 p = mix(position, girar(parpado(position), position.y), aGira);
        float barrido = exp(-pow((position.y - mix(-50., 22., fract(uTiempo * .11))) * .28, 2.));
        vBrillo = .22 + .14 * sin(uTiempo * 1.6 + aSemilla * 40.) * aSemilla + barrido * .9;
        vBrillo *= mix(mix(1., smoothstep(-17., -8., position.y), aGira), 1., smoothstep(.3, 1., uCuerpo));
        ${PROYECTAR}
        gl_PointSize = (1.2 + 1.6 * barrido) * uDensidad;
      }`,
  };
  const malla = new LineSegments(alambre, luz({ ...nodosYLineas, fragmento: "varying float vBrillo; uniform vec3 cLinea; uniform float uCuerpo; void main() { gl_FragColor = vec4(cLinea * vBrillo * .52 * uCuerpo, 1.); }" }));
  const nube = new BufferGeometry();
  for (const nombre of ["position", "aSemilla", "aGira"]) nube.setAttribute(nombre, alambre.getAttribute(nombre) as BufferAttribute);
  const puntos = new Points(nube, luz({ ...nodosYLineas, fragmento: "varying float vBrillo; uniform vec3 cBrillo; uniform float uCuerpo; void main() { gl_FragColor = vec4(cBrillo * vBrillo * 1.5 * uCuerpo, 1.); }" }));
  const contornos = new LineSegments(rasgos, luz({ ...nodosYLineas, fragmento: "varying float vBrillo; uniform vec3 cBrillo; uniform float uCuerpo; void main() { gl_FragColor = vec4(cBrillo * (.62 + vBrillo * .5) * uCuerpo, 1.); }" }));
  figura.add(malla, puntos, contornos);

  // Unas pocas hebras convertidas en filamentos de luz. Son más finas que un píxel: se dibujan de un píxel y brillan en proporción; si no, la barba sale como ruido
  for (const [nombre, parte, fuerza] of [["pelo", 0.13, 0.4], ["barba", 0.08, 0.55], ["ceja", 0.6, 0.5]] as const) {
    const geometria = geometriaDeHebras(hebras[nombre], 5, parte * Math.max(0.5, fraccion));
    figura.add(
      new Mesh(
        geometria,
        luz({
          uniformes: { ...comunes, uAlto: alto, uAncho: { value: 0.62 } },
          vertice: `${verticeDeHebra(0.1, false, 0, true)} varying float vT; void main() { hebra(); vT = position.y; vec3 p = hPunto; ${PROYECTAR} }`,
          fragmento: `varying float vT, vCubre; uniform vec3 cLinea, cBrillo; uniform float uCuerpo; void main() { gl_FragColor = vec4(mix(cLinea * .25, cBrillo, vT * vT) * ${fuerza} * vCubre * uCuerpo, 1.); }`,
        }),
      ),
    );
  }

  // Ojos: globo, anillos del iris y mira
  const globo = new SphereGeometry(1, 32, 20);
  for (const lado of [-1, 1]) {
    figura.add(
      new Mesh(
        globo,
        luz({
          uniformes: { ...comunes, uLado: { value: lado } },
          vertice: /* glsl */ `
            uniform float uLado; varying vec3 vOjo, vVer, vN, vV; ${GIRO}
            void main() {
              ${COLOCAR_OJO}
              vOjo = ro * (position * radios) + centro; vec3 p = girar(vOjo, 2.6); vVer = transpose(rotCabeza(2.6)) * (cameraPosition - p);
              vN = normalMatrix * (rotCabeza(2.6) * (ro * normalize(position / radios))); vV = -(modelViewMatrix * vec4(p, 1.)).xyz;
              ${PROYECTAR}
            }`,
          fragmento: /* glsl */ `
            uniform float uLado, uTiempo, uCuerpo; uniform vec3 cLinea, cBrillo, cAcento; varying vec3 vOjo, vVer, vN, vV;
            ${MIRADA} ${PARPADO}
            void main() {
              if (dot(normalize(vN), normalize(vV)) < 0.) discard;
              vec2 q = enIris(vOjo, normalize(vVer), uLado);
              float d = length(q), w = fwidth(d), f = max(0., 1. - dot(normalize(vN), normalize(vV)));
              float anillo = smoothstep(1.6, 0., abs(d - .62) / w) + smoothstep(1.4, 0., abs(d - .44) / w) * .5;
              float pupila = smoothstep(.25, .2, d) * (.75 + .25 * sin(uTiempo * 3.));
              float marcas = smoothstep(.72, .7, d) * smoothstep(.5, .52, d) * step(.5, fract(atan(q.y, q.x) * 7.64));
              float t = abs(vOjo.x) - 3.27, cierre = uParpado, sup = bordeSup(t), inf = bordeInf(t);
              float abierto = smoothstep(-.02, .05, sup - cierre * (sup - inf) * .95 - vOjo.y) * smoothstep(-.02, .05, vOjo.y - inf) * smoothstep(1.5, 1.3, abs(t));
              gl_FragColor = vec4((cLinea * pow(f, 2.) * .16 + (cBrillo * (anillo + marcas * .5) + cAcento * pupila * 1.6) * mix(.05, 1., abierto)) * uCuerpo, 1.);
            }`,
        }),
      ),
    );
  }

  // El tatuaje se enciende
  figura.add(
    new Mesh(
      partes.BrazoI,
      luz({
        uniformes: { ...comunes, tTinta: { value: texturas.tinta } },
        vertice: `varying vec3 vObj; varying float vFrente; void main() { vObj = position; vFrente = normal.z; vec3 p = position; ${PROYECTAR} }`,
        fragmento: /* glsl */ `
          varying vec3 vObj; varying float vFrente; uniform sampler2D tTinta; uniform vec3 cAcento; uniform float uCuerpo, uTiempo;
          void main() {
            float tinta = texture2D(tTinta, ${enVentana(VENTANA_I)}).r * smoothstep(0., .25, vFrente);
            gl_FragColor = vec4(cAcento * tinta * (.85 + .35 * sin(uTiempo * 1.3 + vObj.x * .55)) * uCuerpo, 1.);
          }`,
      }),
    ),
    crearBuses(u, tiempo, cuerpo),
  );

  const pila = new Group();
  const capas = DIBUJOS.map((dibujo) => crearCapa(dibujo, tiempo, placas));
  capas.forEach(({ grupo }) => pila.add(grupo));
  pila.position.set(0, -27, -8);

  figura.traverse((o) => (o.frustumCulled = false));
  pila.traverse((o) => (o.frustumCulled = false));
  return { fondo, figura, pila, capas, tiempo, cuerpo, placas, alto };
}

export type Interior = ReturnType<typeof crearInterior>;
