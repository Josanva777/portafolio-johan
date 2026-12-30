// El dibujo de la carga: el nombre y el retrato se trazan mientras baja la escena, se rellenan como un afiche y una lente los abre sobre el 3D.
import type { MedidaNombre } from "@/three/encuadre";
import type { AnchoLetra } from "@/three/letras";

type Punto = [x: number, y: number];
type Comando = [tipo: string, ...puntos: number[]];

interface LetraTrazada {
  x: number;
  c: Comando[];
}

interface NombreTrazado extends MedidaNombre {
  letras: LetraTrazada[];
}

/** public/modelo/trazo.json, calcado del personaje en el taller (retrato.mjs). */
export interface DatosTrazo {
  /** Cada contorno: 1 si cierra y luego puntos de una curva suave, en 1/40 de cm y como diferencia con el anterior. */
  figura: number[][];
  piel: number[][];
  tinta: number[][];
  linea: number[][];
  /** Qué tan adelante está el cuerpo en cada altura, de arriba hacia abajo. */
  fondo: [altura: number, profundidad: number][];
  nombre: Record<AnchoLetra, NombreTrazado>;
}

export interface MedidasTrazo {
  ancho: number;
  alto: number;
  densidad: number;
  estilo: AnchoLetra;
  /** Píxeles por centímetro, distancia de la cámara y altura a la que mira. */
  escala: number;
  distancia: number;
  centro: number;
  /** Dónde queda esa altura, en píxeles desde arriba. */
  medio: number;
  /** Dónde empieza el texto que va encima del cuerpo, en píxeles desde arriba. Con 0 no hay. */
  piso: number;
  /** Tamaño de letra y base del nombre, en píxeles. */
  em: number;
  base: number;
}

/** Lo que la página le va contando al pintor. */
export interface PedidoTrazo {
  lienzo?: OffscreenCanvas;
  datos?: DatosTrazo;
  medidas?: MedidasTrazo;
  /** La persona pidió menos movimiento. */
  quieto?: boolean;
  /** Cuánto va de la carga: con 1 termina el dibujo y lo rellena. */
  parte?: number;
  /** Ya se puede abrir la lente. */
  abrir?: boolean;
}

export const AVISO = { TAPA: "tapa", ABRE: "abre", FIN: "fin" } as const;
export type Aviso = (typeof AVISO)[keyof typeof AVISO];

interface Hilo {
  onmessage: ((mensaje: MessageEvent<PedidoTrazo>) => void) | null;
  postMessage: (aviso: Aviso) => void;
  requestAnimationFrame: (cuadro: FrameRequestCallback) => number;
}

/**
 * Corre en su propio hilo (un worker): así va fluido aunque la página esté ocupada armando la escena.
 * La página lo copia como texto (Trazo.tsx): no puede usar nada de afuera.
 */
export function pintor(hilo: Hilo) {
  interface Trazo {
    puntos: Punto[];
    /** Distancia recorrida hasta cada punto. */
    recorrido: number[];
    /** De cuántos lugares a la vez arranca la línea. */
    cabezas: number;
    desde: number;
    hasta: number;
    hecho: number;
    fino: boolean;
  }
  interface Forma {
    color: string;
    contornos: Punto[][];
  }

  const ROJO = "#c1121f";
  const FASE = { DIBUJA: 0, RELLENA: 1, ABRE: 2, FIN: 3 };
  const RELLENO = 0.4;
  const PAUSA = 0.2;
  /** Segundos de dibujo antes de que empiece a pasar la onda. */
  const PACIENCIA = 1.4;
  const { min, max, hypot, ceil, round, sin, cos, exp, PI } = Math;
  const entre = (v: number, a = 0, b = 1) => min(b, max(a, v));

  const pedido: PedidoTrazo = {};
  let m: MedidasTrazo;
  let hoja: OffscreenCanvasRenderingContext2D;
  /** Las líneas solas: la hoja las copia y les suma la onda. */
  let trama: OffscreenCanvasRenderingContext2D;
  let onda: OffscreenCanvasRenderingContext2D;
  let trazos: Trazo[] = [];
  let capas: OffscreenCanvas[] = [];
  let formas: Forma[][] = [];
  let siluetas: Punto[][] = [];
  let centro: Punto = [0, 0];
  let fase = FASE.DIBUJA;
  let avance = 0;
  let limpiezas = 0;
  let reloj = 0;
  let previo = 0;

  // ---- De centímetros a píxeles ----
  const profundidad = (y: number) => {
    const { fondo } = pedido.datos!;
    const i = fondo.findIndex(([altura]) => altura <= y);
    if (i < 1) return fondo.at(i)![1];
    const [[ya, za], [yb, zb]] = [fondo[i - 1], fondo[i]];
    return za + ((zb - za) * (ya - y)) / (ya - yb);
  };
  /** El retrato se calcó con la cámara de una pantalla 16:9 (a 200,6 cm y 9,2 por debajo de los ojos). Con otra, lo que está más cerca se corre un poco. */
  const ubicar = (x: number, y: number): Punto => {
    const z = profundidad(y);
    const calco = (200.64 - z) / 200.64;
    const k = (m.escala * m.distancia) / (m.distancia - z);
    return [m.ancho / 2 + x * calco * k, m.medio - ((y + 9.2) * calco - 9.2 - m.centro) * k];
  };
  const doblar = (puntos: Punto[], [bx, by]: Punto, [cx, cy]: Punto) => {
    const [ax, ay] = puntos.at(-1)!;
    const pasos = max(1, ceil((hypot(bx - ax, by - ay) + hypot(cx - bx, cy - by)) / 3));
    for (let i = 1; i <= pasos; i++) {
      const t = i / pasos;
      const u = 1 - t;
      puntos.push([u * u * ax + 2 * u * t * bx + t * t * cx, u * u * ay + 2 * u * t * by + t * t * cy]);
    }
  };
  const medio = (a: Punto, b: Punto): Punto => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const desplegar = ([cierra, ...d]: number[]) => {
    const guias: Punto[] = [];
    let [x, y] = [0, 0];
    for (let i = 0; i < d.length; i += 2) guias.push(ubicar((x += d[i]) / 40, (y += d[i + 1]) / 40));
    const n = guias.length;
    const puntos = [cierra ? medio(guias[n - 1], guias[0]) : guias[0]];
    for (let i = 0; i < n - 1 + cierra; i++) doblar(puntos, guias[i], medio(guias[i], guias[(i + 1) % n]));
    return puntos;
  };
  const deletrear = ({ letras, ancho }: NombreTrazado) =>
    letras.map(({ x, c }) => {
      const contornos: Punto[][] = [];
      const punto = (px: number, py: number): Punto => [m.ancho / 2 + (px + x - ancho / 2) * m.em, m.base - py * m.em];
      for (const [tipo, ...p] of c) {
        const linea = contornos.at(-1)!;
        if (tipo === "M") contornos.push([punto(p[0], p[1])]);
        else if (tipo === "Q") doblar(linea, punto(p[0], p[1]), punto(p[2], p[3]));
        else {
          const fin = tipo === "L" ? punto(p[0], p[1]) : linea[0];
          doblar(linea, medio(linea.at(-1)!, fin), fin);
        }
      }
      return contornos;
    });

  // ---- Trazos ----
  const dentro = ([x, y]: Punto, contorno: Punto[]) => {
    let si = false;
    for (let i = 0, j = contorno.length - 1; i < contorno.length; j = i++) {
      const [[ax, ay], [bx, by]] = [contorno[i], contorno[j]];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) si = !si;
    }
    return si;
  };
  /** Las letras pasan por detrás de la figura: de cada contorno quedan los tramos a la vista. */
  const asomar = (puntos: Punto[]) => {
    const tapado = puntos.map((p) => siluetas.some((s) => dentro(p, s)));
    if (!tapado.includes(true)) return [puntos];
    const tramos: Punto[][] = [[]];
    puntos.forEach((p, i) => {
      if (i && tapado[i] !== tapado[i - 1]) {
        let [fuera, adentro] = tapado[i] ? [puntos[i - 1], p] : [p, puntos[i - 1]];
        for (let k = 0; k < 5; k++) {
          const corte = medio(fuera, adentro);
          if (siluetas.some((s) => dentro(corte, s))) adentro = corte;
          else fuera = corte;
        }
        if (tapado[i]) {
          tramos.at(-1)!.push(fuera);
          tramos.push([]);
        } else tramos.at(-1)!.push(fuera);
      }
      if (!tapado[i]) tramos.at(-1)!.push(p);
    });
    return tramos.filter((t) => t.length > 1);
  };
  const trazar = (puntos: Punto[], desde: number, dura: number, fino = false) => {
    const recorrido = [0];
    for (let i = 1; i < puntos.length; i++) recorrido.push(recorrido[i - 1] + hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]));
    const largo = recorrido.at(-1)!;
    trazos.push({ puntos, recorrido, cabezas: max(1, round(largo / (m.alto * 0.24))), desde, hasta: min(1, desde + dura), hecho: 0, fino: fino && largo < m.alto * 0.25 });
  };
  /** Agrega el pedazo de línea que va de `a` a `b`. */
  const tramo = ({ puntos, recorrido }: Trazo, a: number, b: number) => {
    let [i, j] = [1, recorrido.length - 1];
    while (i < j) {
      const k = (i + j) >> 1;
      if (recorrido[k] < a) i = k + 1;
      else j = k;
    }
    const en = (s: number, k: number): Punto => {
      const t = entre((s - recorrido[k - 1]) / (recorrido[k] - recorrido[k - 1] || 1));
      const [[ax, ay], [bx, by]] = [puntos[k - 1], puntos[k]];
      return [ax + (bx - ax) * t, ay + (by - ay) * t];
    };
    trama.moveTo(...en(a, i));
    for (; i < recorrido.length - 1 && recorrido[i] < b; i++) trama.lineTo(...puntos[i]);
    trama.lineTo(...en(b, i));
  };
  /** Las líneas solo crecen: en cada cuadro se dibuja lo nuevo y nada más. */
  const crecer = () => {
    for (const fino of [false, true]) {
      trama.beginPath();
      for (const t of trazos) {
        if (t.fino !== fino) continue;
        const hasta = 1 - (1 - entre((avance - t.desde) / (t.hasta - t.desde))) ** 1.7;
        if (hasta <= t.hecho) continue;
        const parte = t.recorrido.at(-1)! / t.cabezas;
        for (let i = 0; i < t.cabezas; i++) tramo(t, max(0, (i + t.hecho) * parte - 0.3), (i + hasta) * parte);
        t.hecho = hasta;
      }
      trama.lineWidth = entre(m.alto / 540, 1.3, 2.4) * (fino ? 0.62 : 1);
      trama.strokeStyle = "#fff";
      trama.stroke();
    }
  };
  /** Si la espera se alarga, una onda con la luz de la lente recorre el dibujo de arriba abajo: siempre hay algo vivo. */
  const iluminar = () => {
    const fuerza = entre((1 - avance) * 10) * entre(reloj - PACIENCIA);
    if (!fuerza) return;
    const alto = onda.canvas.height / m.densidad;
    const y = (((reloj - PACIENCIA) * 0.6) % 1) * (m.alto + alto) - alto;
    const engorda = entre(m.alto / 640, 1, 1.6);
    onda.clearRect(0, 0, m.ancho, alto);
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      onda.drawImage(trama.canvas, dx * engorda, dy * engorda - y, m.ancho, m.alto);
    const luz = onda.createLinearGradient(0, 0, 0, alto);
    for (const [en, alfa] of [
      [0, 0],
      [0.5, 0.35],
      [0.85, 1],
      [1, 0],
    ])
      luz.addColorStop(en, `rgba(214, 238, 255, ${alfa})`);
    onda.globalCompositeOperation = "source-in";
    onda.fillStyle = luz;
    onda.fillRect(0, 0, m.ancho, alto);
    onda.globalCompositeOperation = "source-over";
    hoja.globalAlpha = fuerza;
    hoja.drawImage(onda.canvas, 0, y, m.ancho, alto);
    hoja.globalAlpha = 1;
  };

  // ---- Afiche ----
  const otraHoja = (alto = 1) => {
    const c = new OffscreenCanvas(hoja.canvas.width, ceil(hoja.canvas.height * alto)).getContext("2d")!;
    c.scale(m.densidad, m.densidad);
    return c;
  };
  const estampar = (tintas: Forma[], calar = false) => {
    const c = otraHoja();
    const pintar = (contornos: Punto[][], color: string) => {
      c.beginPath();
      for (const puntos of contornos) {
        puntos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
      }
      c.fillStyle = color;
      c.fill("evenodd");
    };
    for (const { contornos, color } of tintas) pintar(contornos, color);
    if (calar) {
      c.globalCompositeOperation = "destination-out";
      pintar(siluetas, "#000");
    }
    return c.canvas;
  };

  const armar = () => {
    m = pedido.medidas!;
    const { figura, piel, tinta, linea, nombre } = pedido.datos!;
    const lienzo = pedido.lienzo!;
    lienzo.width = round(m.ancho * m.densidad);
    lienzo.height = round(m.alto * m.densidad);
    hoja = lienzo.getContext("2d")!;
    hoja.scale(m.densidad, m.densidad);
    trama = otraHoja();
    trama.lineJoin = "round";
    onda = otraHoja(0.3);

    siluetas = figura.map(desplegar);
    const letras = deletrear(nombre[m.estilo]);
    const tintas = tinta.map(desplegar);
    formas = [
      letras.map((contornos) => ({ color: "#fff", contornos })),
      [
        { color: ROJO, contornos: siluetas },
        { color: "#e8443f", contornos: piel.map(desplegar) },
      ],
      [{ color: "#0c0a0b", contornos: tintas }],
    ];
    capas = [];
    trazos = [];
    centro = ubicar(0, 0.5);
    letras.forEach((contornos, i) => contornos.flatMap(asomar).forEach((puntos) => trazar(puntos, i * 0.06, 0.5)));
    // El retrato va de afuera hacia adentro. Los ojos salen de un tirón: a medio dibujar se ven raros
    const ojos = ubicar(0, 2.9);
    [...tintas, ...linea.map(desplegar)].forEach((puntos, i) => {
      const lejos = max(...puntos.map(([x, y]) => hypot(x - ojos[0], y - ojos[1]))) / m.escala;
      const esOjo = lejos < 6 && puntos.every(([, y]) => Math.abs(y - ojos[1]) < 1.5 * m.escala);
      trazar(puntos, esOjo ? 0.5 : 0.06 + 0.42 * (1 - entre(lejos / 24)) + 0.09 * ((i * 0.618) % 1), esOjo ? 0.1 : 0.46, lejos > 30);
    });
  };

  const pintarAfiche = (e: number) => {
    // Cada tinta cae un poco corrida y encaja, como en una serigrafía
    const corre = (1 - e) ** 3 * m.alto * 0.012;
    const lugar: Punto[] = [
      [0, corre],
      [-corre, corre * 0.4],
      [corre, -corre * 0.5],
    ];
    hoja.globalAlpha = 1;
    hoja.fillStyle = ROJO;
    hoja.fillRect(0, 0, m.ancho, m.alto);
    if (e < 1) {
      hoja.globalAlpha = 1 - e;
      hoja.drawImage(capas[3], 0, 0, m.ancho, m.alto);
    }
    for (let i = 0; i < 3; i++) {
      hoja.globalAlpha = entre((e - i * 0.16) / 0.5);
      hoja.drawImage(capas[i], ...lugar[i], m.ancho, m.alto);
    }
    hoja.globalAlpha = 1;
    desvanecer("source-over");
  };

  /** En vertical el texto va encima del cuerpo: el dibujo se desvanece antes de llegar a él. */
  const desvanecer = (modo: GlobalCompositeOperation) => {
    if (!m.piso) return;
    const inicio = m.piso - m.escala * 9;
    const velo = hoja.createLinearGradient(0, inicio, 0, m.piso);
    velo.addColorStop(0, `${ROJO}00`);
    velo.addColorStop(1, ROJO);
    hoja.globalCompositeOperation = modo;
    hoja.fillStyle = velo;
    hoja.fillRect(0, inicio, m.ancho, m.alto);
    hoja.globalCompositeOperation = "source-over";
  };

  /** La misma lente líquida del sitio: primero descubre la cara y después toda la escena. */
  const pintarLente = (t: number) => {
    const cara = 13.5 * m.escala;
    const total = hypot(max(centro[0], m.ancho - centro[0]), max(centro[1], m.alto - centro[1])) * 1.08;
    const asoma = 1 - (1 - entre(t / 0.42)) ** 3;
    const abre = entre((t - 0.4) / 0.72);
    const radio = cara * asoma + (total - cara) * abre ** 2.4;
    hoja.beginPath();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * 2 * PI;
      const r = radio * (1 + 0.016 * sin(a * 3 + t * 5) + 0.011 * sin(a * 5 - t * 7));
      hoja.lineTo(centro[0] + cos(a) * r, centro[1] + sin(a) * r);
    }
    hoja.closePath();
    hoja.globalCompositeOperation = "destination-out";
    hoja.fillStyle = ROJO;
    hoja.fill();
    hoja.globalCompositeOperation = "source-over";
    for (const [ancho, fuerza] of [
      [26, 0.035],
      [18, 0.05],
      [11, 0.08],
      [6, 0.16],
      [2.4, 0.95],
    ]) {
      hoja.lineWidth = ancho;
      hoja.strokeStyle = `rgba(214, 238, 255, ${fuerza})`;
      hoja.stroke();
    }
    return abre >= 1;
  };

  // ---- Tiempo ----
  const cambiar = (nueva: number) => {
    fase = nueva;
    reloj = 0;
  };
  const cuadro = (ahora: number) => {
    const dt = min(0.05, (ahora - previo) / 1000);
    previo = ahora;
    reloj += dt;
    const parte = pedido.parte ?? 0;
    if (fase === FASE.DIBUJA) {
      if (pedido.quieto) avance = 1;
      else if (parte >= 1) avance = min(1, avance + dt * 1.1);
      else {
        // Sigue a la carga real, pero nunca se detiene del todo ni pega saltos
        const paciente = 0.1 + (0.85 * reloj) / (reloj + 1.9);
        const meta = max(paciente, parte * 0.94);
        avance += max(0, min(dt * 0.95, (meta - avance) * (1 - exp(-dt * 7))));
      }
      // Donde un pedazo de línea empalma con otro quedan puntitos: cada tanto se repasa todo de una vez
      if (avance * 5 >= limpiezas + 1) {
        limpiezas++;
        trama.clearRect(0, 0, m.ancho, m.alto);
        for (const t of trazos) t.hecho = 0;
      }
      crecer();
      hoja.clearRect(0, 0, m.ancho, m.alto);
      hoja.drawImage(trama.canvas, 0, 0, m.ancho, m.alto);
      iluminar();
      desvanecer("destination-out");
      // Las planchas del afiche se preparan de a una, antes de que hagan falta
      if (avance > 0.55 && capas.length < 3) capas.push(estampar(formas[capas.length], !capas.length));
      if (avance >= 1 && parte >= 1 && capas.length === 3) {
        capas.push(trama.canvas);
        cambiar(FASE.RELLENA);
      }
    } else if (fase === FASE.RELLENA) {
      pintarAfiche(pedido.quieto ? 1 : entre(reloj / RELLENO));
      if (reloj === dt) hilo.postMessage("tapa"); // desde acá la hoja es opaca: la página ya puede quitar el fondo de atrás
      if (pedido.abrir && reloj > RELLENO + PAUSA) {
        hilo.postMessage("abre");
        if (pedido.quieto) return hilo.postMessage("fin");
        cambiar(FASE.ABRE);
      }
    } else if (fase === FASE.ABRE) {
      pintarAfiche(1);
      if (pintarLente(reloj)) {
        hoja.clearRect(0, 0, m.ancho, m.alto);
        cambiar(FASE.FIN);
      }
    } else return hilo.postMessage("fin");
    hilo.requestAnimationFrame(cuadro);
  };

  hilo.onmessage = ({ data }) => {
    const nuevo = !pedido.datos && data.datos;
    Object.assign(pedido, data);
    if (data.medidas && pedido.datos) {
      armar();
      if (fase === FASE.RELLENA || fase === FASE.ABRE) {
        capas = [...formas.map((f, i) => estampar(f, !i)), trama.canvas];
      }
    }
    if (nuevo) hilo.requestAnimationFrame((t) => cuadro((previo = t)));
  };
}
