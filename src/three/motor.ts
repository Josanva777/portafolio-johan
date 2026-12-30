// Motor de la escena: arma los dos mundos, los une con la lente (o con la cortina, en vertical) y los mueve con el cursor, el dedo y el scroll.
import {
  ACESFilmicToneMapping,
  Group,
  MathUtils,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { crearEspera, crearRespiro, estrenar, traerTextura } from "./arranque";
import { cargarModelo } from "./cargar";
import { Cortina } from "./cortina";
import { encuadrarPortada } from "./encuadre";
import { crearPared, iluminar, pinturaDeLetras, profundidadDeLetras } from "./estudio";
import { Lente } from "./lente";
import { ANCHO_LETRA, crearRotulo, type DatosLetras, type UniformesEntrada } from "./letras";
import { crearUniformes, parpadoEnReposo } from "./materiales";
import { apuntar } from "./mirada";
import { crearPersonaje } from "./personaje";
import { insistir } from "./insistir";
import { crearInterior, crearRotuloPlano } from "./rayosx";

const { clamp, lerp, smoothstep, damp } = MathUtils;
const FOV = 22;
/** La lente de la carga tarda un poco en llegar a las letras: JOHAN espera pegado a la pared y sale cuando ya se ve. */
const ANTESALA = 0.5;
/** Desde cuándo la cabeza y la cámara siguen al cursor. Antes, quietas: la escena tiene que calzar con el dibujo. */
const SUELTA = 0.45;
const CENTRO = new Vector2(0.5, 0.5);
/** Dónde va el apellido: apoyado en los brazos, delante de la manga. La mano lo tapa por plantilla, esté donde esté. */
const Y_APELLIDO = -32.8;
const Z_APELLIDO = 5.2;
/** Separación entre las placas del stack ya abierto y, en vertical, la altura a la que se enciende cada una. */
const SEPARA = 5;
const Y_PLACA = -23.5;

export interface OpcionesMotor {
  lienzo: HTMLCanvasElement;
  senal: AbortSignal;
  alAvanzar: (parte: number) => void;
}

export interface Motor {
  /** Echa a andar la entrada: hasta ese momento la escena posa quieta, igual que el dibujo de la carga. */
  mostrar: () => void;
  destruir: () => void;
}

/** Tope de píxeles por cuadro: por encima de esto la nitidez extra no se nota. */
const PRESUPUESTO = 4_700_000;
const PRESUPUESTO_TACTIL = 3_000_000;
/** En un celular, desde dos píxeles por punto ya no se distinguen los escalones. */
const DENSIDAD_TACTIL = 2;
/** En un monitor común se dibuja más grande y se reduce: el pelo, los labios y los bordes salen suaves, sin escalones. Si la gráfica no llega, calibrar() la baja antes de mostrar nada. */
const DENSIDAD_MINIMA = 1.5;
/** El interior es luz difusa: con menos píxeles se ve igual. */
const PRESUPUESTO_INTERIOR = 2_100_000;
/** Lo que puede tardar un cuadro completo, en milisegundos, para ir a 60 por segundo con holgura. */
const META = 13.5;

interface Calidad {
  densidad: number;
  hebras: number;
  sombra: number;
  muestras: number;
}

interface Encuadre {
  objetivo: Vector3;
  distancia: number;
  /** Giro y altura de la cámara alrededor del objetivo, en radianes. */
  giro: number;
  altura: number;
  /** Corrimiento del cuadro, en fracción del ancho y del alto. */
  corre: Vector2;
}

function elegirCalidad(): Calidad {
  const tactil = matchMedia("(pointer: coarse)").matches;
  const pixeles = innerWidth * innerHeight;
  if (tactil) return { densidad: Math.min(devicePixelRatio, DENSIDAD_TACTIL, Math.sqrt(PRESUPUESTO_TACTIL / pixeles)), hebras: 0.45, sombra: 1024, muestras: 2 };
  return { densidad: Math.min(Math.max(devicePixelRatio, DENSIDAD_MINIMA), 1.75, Math.sqrt(PRESUPUESTO / pixeles)), hebras: 1, sombra: 2048, muestras: 4 };
}

/** Baja las imágenes a la vez y se las entrega a la gráfica de a una. */
async function cargarTexturas(senal: AbortSignal, entregar: (textura: Texture) => Promise<void>) {
  const bajadas = ["piel", "relieve", "brazo-i", "brazo-d", "tinta"].map((nombre) => traerTextura(`/modelo/${nombre}.webp`, senal));
  const [piel, relieve, brazoI, brazoD, tinta] = await Promise.all(bajadas);
  for (const textura of [piel, brazoI, brazoD]) textura.colorSpace = SRGBColorSpace;
  for (const textura of [piel, relieve, brazoI, brazoD]) textura.anisotropy = 8;
  const texturas = { piel, relieve, brazoI, brazoD, tinta };
  for (const textura of Object.values(texturas)) await entregar(textura);
  return texturas;
}

/** `util` es el alto que se ve con las barras del navegador puestas; `alto`, el del lienzo entero. */
const progreso = (seccion: Element | null, util: number, alto: number) => {
  if (!seccion) return { entra: 0, recorre: 0, visible: false };
  const { top, height, bottom } = seccion.getBoundingClientRect();
  return {
    entra: clamp((util - top) / util, 0, 1),
    recorre: clamp(-top / Math.max(1, height - util), 0, 1),
    visible: top < alto && bottom > 0,
  };
};

export async function crearMotor({ lienzo, senal, alAvanzar }: OpcionesMotor): Promise<Motor> {
  const calidad = elegirCalidad();
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const tactil = matchMedia("(pointer: coarse)").matches;

  // Si el navegador solo puede dibujar por software, mejor el afiche que una escena a tirones
  const renderer = new WebGLRenderer({ canvas: lienzo, antialias: false, alpha: false, powerPreference: "high-performance", stencil: false, failIfMajorPerformanceCaveat: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.info.autoReset = false;
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";

  const respiro = crearRespiro(senal);
  const espera = crearEspera(renderer.getContext() as WebGL2RenderingContext, senal);

  const u = crearUniformes();
  const superficie = new Scene();
  const [modelo, texturas, letras] = await Promise.all([
    insistir(senal, () => cargarModelo("/modelo/johan.bin", senal, (p) => alAvanzar(p * 0.7), respiro)),
    cargarTexturas(senal, (textura) => {
      renderer.initTexture(textura);
      return espera();
    }),
    insistir(senal, () => fetch("/modelo/letras.json", { signal: senal }).then((r) => r.json() as Promise<DatosLetras>)),
    iluminar(renderer, superficie, u.uLuz.value, calidad.sombra),
  ]);

  /** Densidad del interior: los nodos se miden en píxeles y no deben crecer al bajar la resolución. */
  const densidad = { value: 1 };
  const entrada: UniformesEntrada = { uReloj: { value: 0 }, uCaida: { value: 4 } };
  const reloj = entrada.uReloj;
  const camara = new PerspectiveCamera(FOV, 1, 30, 460);

  // Superficie
  const personaje = crearPersonaje(modelo, texturas, u, calidad.hebras);
  const pared = crearPared();
  superficie.add(personaje, pared);
  await respiro();

  // Interior
  const interior = new Scene();
  const adentro = crearInterior(modelo, texturas, u, densidad, calidad.hebras);
  interior.add(adentro.fondo, adentro.figura, adentro.pila);
  await respiro();

  // El nombre, en los dos mundos y en dos anchos de letra
  const pintura = { JOHAN: pinturaDeLetras(entrada, false), SÁNCHEZ: pinturaDeLetras(entrada, true) };
  const sombraDeLetras = profundidadDeLetras(entrada);
  const rotulos = Object.values(ANCHO_LETRA).map((estilo) => {
    const nombre = crearRotulo(letras, estilo, "JOHAN");
    const apellido = crearRotulo(letras, estilo, "SÁNCHEZ");
    const solido = [new Mesh(nombre.solida, pintura.JOHAN), new Mesh(apellido.solida, pintura.SÁNCHEZ)];
    solido[1].castShadow = true;
    solido[1].renderOrder = 2;
    solido[1].customDepthMaterial = sombraDeLetras;
    for (const malla of solido) {
      malla.receiveShadow = true;
      malla.frustumCulled = false;
    }
    const plano = [crearRotuloPlano(nombre, entrada, false, densidad), crearRotuloPlano(apellido, entrada, true, densidad)];
    const fuera = new Group().add(...solido);
    const dentro = new Group().add(...plano);
    superficie.add(fuera);
    interior.add(dentro);
    const ubicar = (cual: 0 | 1, em: number, y: number, z: number) => {
      for (const objeto of [solido[cual], plano[cual]]) {
        objeto.scale.setScalar(em);
        objeto.position.set(0, y, z);
      }
    };
    return { estilo, nombre, apellido, fuera, dentro, ubicar };
  });

  await respiro();

  const lente = new Lente(calidad.muestras, renderer.extensions.has("EXT_color_buffer_float"));

  // ---- Composición según la pantalla ----
  let ancho = 1;
  let alto = 1;
  let util = 1;
  let altoPie = 0;
  let vertical = false;
  let distanciaHeroe = 200;
  let centroHeroe = -9;
  let huella = "";
  const heroe = document.getElementById("inicio");
  const pie = document.getElementById("pie-heroe");
  const nombres = { ancha: rotulos[0].nombre, alta: rotulos[1].nombre };
  const medir = () => {
    ancho = lienzo.clientWidth || innerWidth;
    alto = lienzo.clientHeight || innerHeight;
    // En el celular el lienzo sigue por detrás de las barras del navegador. La portada se compone con lo que se ve al entrar; lo demás queda de fondo
    util = Math.min(alto, heroe?.offsetHeight || alto);
    altoPie = pie?.offsetHeight ?? 200;
    const nueva = [ancho, alto, util, altoPie, calidad.densidad].join();
    if (nueva === huella) return; // rehacer los lienzos cuesta: solo si algo cambió
    huella = nueva;
    renderer.setPixelRatio(calidad.densidad);
    renderer.setSize(ancho, alto, false);
    densidad.value = Math.min(calidad.densidad, Math.sqrt(PRESUPUESTO_INTERIOR / (ancho * alto)));
    u.uAlto.value = Math.round(alto * calidad.densidad);
    adentro.alto.value = Math.round(alto * densidad.value);
    lente.medir(Math.round(ancho * calidad.densidad), u.uAlto.value, densidad.value / calidad.densidad);
    camara.aspect = ancho / util;
    const portada = encuadrarPortada(ancho, util, altoPie, nombres);
    ({ vertical, distancia: distanciaHeroe, centro: centroHeroe } = portada);
    const enBrazos = (portada.visible * camara.aspect * (distanciaHeroe - Z_APELLIDO - 0.9)) / distanciaHeroe;
    for (const r of rotulos) {
      const usa = r.estilo === (vertical ? ANCHO_LETRA.ALTA : ANCHO_LETRA.ANCHA);
      r.fuera.visible = r.dentro.visible = usa;
      if (!usa) continue;
      const emApellido = Math.min((enBrazos * 0.9) / r.apellido.ancho, vertical ? 15 : 21.5);
      r.ubicar(0, portada.em, portada.yNombre, -26);
      r.ubicar(1, emApellido, Y_APELLIDO, Z_APELLIDO);
      entrada.uCaida.value = Math.max(4, (centroHeroe + portada.visible / 2 - Y_APELLIDO) / emApellido + 0.2);
    }
  };
  medir();
  // Cambiar el tamaño del lienzo lo borra: se hace dentro del cuadro, justo antes de pintar. Acá mismo quedaría en blanco hasta el cuadro siguiente
  let porMedir = false;
  const observador = new ResizeObserver(() => {
    porMedir = true;
  });
  observador.observe(lienzo);
  if (heroe) observador.observe(heroe);
  if (pie) observador.observe(pie);

  // ---- Entrada del usuario ----
  const cursor = new Vector2(0.5, 0.5);
  const suave = new Vector2(0.5, 0.5);
  let ultimoMovimiento = -10;
  let ahora = 0;
  /** Hay un dedo en la pantalla: el interior asoma debajo de él. */
  let toca = false;
  const mover = (e: PointerEvent) => {
    cursor.set(e.clientX / ancho, 1 - e.clientY / alto);
    ultimoMovimiento = ahora;
  };
  const tocar = (e: PointerEvent) => {
    mover(e);
    if (e.pointerType !== "touch") return;
    toca = true;
    if (vertical) lente.posar(cursor);
  };
  const levantar = () => {
    toca = false;
  };
  addEventListener("pointermove", mover, { passive: true });
  addEventListener("pointerdown", tocar, { passive: true });
  addEventListener("pointerup", levantar, { passive: true });
  addEventListener("pointercancel", levantar, { passive: true });

  const fila = document.getElementById("cortina");
  const cortina = heroe && fila ? new Cortina(heroe, fila, quieto) : undefined;

  /** El texto de la portada se va apenas se baja: si no, cruzaría por encima del personaje y de las letras. */
  let queda = 1;
  const retirar = (parte: number) => {
    if (!pie || parte === queda) return;
    queda = parte;
    pie.style.opacity = String(parte);
    pie.style.visibility = parte ? "" : "hidden";
  };

  const secciones = { dentro: document.getElementById("dentro"), contacto: document.getElementById("contacto"), tapa: document.getElementById("tapa") };

  // ---- Parpadeo ----
  let proximoParpadeo = 2.2;
  let parpadeo = -1;
  const parpadear = (dt: number) => {
    if (ahora > proximoParpadeo) {
      parpadeo = 0;
      proximoParpadeo = ahora + 2.4 + Math.random() * 3.6;
    }
    let cierre = 0;
    if (parpadeo >= 0) {
      parpadeo += dt;
      cierre = parpadeo < 0.07 ? parpadeo / 0.07 : clamp(1 - (parpadeo - 0.1) / 0.16, 0, 1);
      if (parpadeo > 0.3) parpadeo = -1;
    }
    u.uParpado.value = damp(u.uParpado.value, Math.max(parpadoEnReposo(u.uMira.value.y), cierre), 45, dt);
  };

  // ---- Mirada ----
  // Un ojo vivo nunca se queda clavado: cada tanto salta un pelo
  const salto = new Vector2();
  const desvio = new Vector2();
  const hacia = new Vector3();
  let proximoSalto = 1;
  const saltar = () => {
    if (quieto || ahora < proximoSalto) return;
    salto.set(0.022 * Math.sin(ahora * 91.7), 0.013 * Math.sin(ahora * 57.3));
    proximoSalto = ahora + 0.5 + Math.random() * 1.8;
  };

  // ---- Cámara ----
  const cuadro: Encuadre = { objetivo: new Vector3(), distancia: 200, giro: 0, altura: 0, corre: new Vector2() };
  const destino: Encuadre = { objetivo: new Vector3(), distancia: 200, giro: 0, altura: 0, corre: new Vector2() };
  const pecho = new Vector3();
  let sinUbicar = true;
  let enContacto = false;

  const encuadrar = (apertura: number, recorrido: number, contacto: boolean, dt: number) => {
    const px = quieto ? 0 : suave.x - 0.5;
    const py = quieto ? 0 : suave.y - 0.5;
    if (contacto) {
      destino.objetivo.set(0, vertical ? -7 : -6, 0);
      destino.distancia = distanciaHeroe * (vertical ? 0.86 : 0.72);
      destino.corre.set(vertical ? 0 : -0.245, vertical ? 0.2 : 0);
      destino.giro = px * 0.12;
      destino.altura = py * -0.05;
    } else {
      const k = smoothstep(recorrido, 0, 0.12);
      const entra = smoothstep(apertura, 0.15, 1);
      destino.objetivo.set(0, lerp(centroHeroe, -26, entra), lerp(0, -8, entra));
      destino.distancia = lerp(distanciaHeroe, vertical ? 124 : 98, entra * 0.55 + k * 0.45);
      destino.giro = lerp(px * 0.14, -0.5 + px * 0.16 + recorrido * 0.35, entra);
      destino.altura = lerp(-py * 0.06, 0.42 - py * 0.08, entra);
      destino.corre.set(lerp(0, vertical ? 0 : -0.225, entra), lerp(0, vertical ? 0.17 : 0, entra));
    }
    const l = sinUbicar ? 1000 : 5;
    sinUbicar = false;
    cuadro.objetivo.x = damp(cuadro.objetivo.x, destino.objetivo.x, l, dt);
    cuadro.objetivo.y = damp(cuadro.objetivo.y, destino.objetivo.y, l, dt);
    cuadro.objetivo.z = damp(cuadro.objetivo.z, destino.objetivo.z, l, dt);
    cuadro.distancia = damp(cuadro.distancia, destino.distancia, l, dt);
    cuadro.giro = damp(cuadro.giro, destino.giro, l, dt);
    cuadro.altura = damp(cuadro.altura, destino.altura, l, dt);
    cuadro.corre.set(damp(cuadro.corre.x, destino.corre.x, l, dt), damp(cuadro.corre.y, destino.corre.y, l, dt));
    const { objetivo, distancia, giro, altura, corre } = cuadro;
    camara.position.set(
      objetivo.x + Math.sin(giro) * Math.cos(altura) * distancia,
      objetivo.y + Math.sin(altura) * distancia,
      objetivo.z + Math.cos(giro) * Math.cos(altura) * distancia,
    );
    camara.lookAt(objetivo);
    camara.setViewOffset(ancho, util, corre.x * ancho, corre.y * util, ancho, alto);
    camara.updateMatrixWorld();
  };

  // ---- Bucle ----
  let cuadroId = 0;
  let previo = performance.now();
  let pulso = previo;
  let ritmo = 16;
  let salta = false;
  let sombraAlDia = false;
  let visible = false;
  /** La escena estuvo sin verse: lo que se mueve con inercia aparece ya en su lugar. */
  let vuelve = true;
  let n = 0;
  let lentos = 0;
  let medidos = 0;

  const adaptar = (ms: number) => {
    if (++n < 40 || document.hidden) return;
    medidos++;
    if (ms > 21) lentos++;
    if (medidos < 45) return;
    if (lentos > 24 && calidad.densidad > 0.75) {
      calidad.densidad = Math.max(0.75, calidad.densidad * 0.84);
      porMedir = true;
      n = 20;
    }
    medidos = lentos = 0;
  };

  const dibujar = (conInterior: boolean) => {
    renderer.info.reset();
    if (!lente.cubre) {
      renderer.setRenderTarget(lente.superficie);
      renderer.render(superficie, camara);
    }
    if (conInterior) {
      lente.recortar();
      renderer.setRenderTarget(lente.interior);
      renderer.render(interior, camara);
    }
    lente.componer(renderer, ahora);
  };

  /** Mientras el dibujo de la carga tapa la escena, cronometra unos cuadros completos y ajusta la resolución al equipo. */
  const calibrar = async () => {
    let ms = Infinity;
    for (let i = 0; i < 4; i++) {
      const inicio = performance.now();
      renderer.shadowMap.needsUpdate = true;
      dibujar(true);
      await espera();
      ms = Math.min(ms, performance.now() - inicio);
    }
    if (ms < META) return;
    calidad.densidad = Math.max(0.75, calidad.densidad * Math.sqrt(META / ms));
    medir();
    dibujar(true);
    await espera();
  };

  const pintar = (t: number) => {
    cuadroId = requestAnimationFrame(pintar);
    // En monitores de 120 o 144 Hz se pinta un cuadro de cada dos: va parejo y no calienta el equipo
    ritmo = lerp(ritmo, t - pulso, 0.06);
    pulso = t;
    salta = ritmo < 10 && !salta;
    if (salta) return;
    const ms = t - previo;
    const dt = Math.min(0.05, ms / 1000);
    previo = t;
    const d = progreso(secciones.dentro, util, alto);
    const c = progreso(secciones.contacto, util, alto);
    const tapado = secciones.tapa ? secciones.tapa.getBoundingClientRect().top <= 0 && !c.visible : false;
    if (tapado) {
      vuelve = true;
      return;
    }
    if (porMedir) {
      porMedir = false;
      medir();
    }
    if (visible) {
      ahora += dt;
      reloj.value = quieto ? 9 : reloj.value + dt;
    }
    if (c.visible !== enContacto) {
      enContacto = c.visible;
      sinUbicar = vuelve = true;
    }

    const inactivo = ahora - ultimoMovimiento;
    // Al levantar el dedo, vuelve a mirar al frente
    const mira = reloj.value < SUELTA || (tactil && !toca && inactivo > 1.6) ? CENTRO : cursor;
    suave.set(damp(suave.x, mira.x, 9, dt), damp(suave.y, mira.y, 9, dt));
    encuadrar(d.entra, d.recorre, enContacto, dt);
    retirar(1 - smoothstep(d.entra, 0, 0.12));

    // La cabeza sigue al cursor. Los ojos miran a quien está frente a la pantalla y solo se van con el cursor si se aleja hacia un lado o sube
    const respira = quieto ? 0 : Math.sin(ahora * 0.9) * 0.012;
    const fx = enContacto && !vertical ? 0.745 : 0.5;
    const mx = clamp((suave.x - fx) * 2, -1, 1);
    const enUtil = (y: number) => 1 - ((1 - y) * alto) / util;
    const my = clamp((enUtil(suave.y) - (vertical ? 0.62 : 0.66)) * 2, -1, 1);
    const cabeceo = my < 0 ? 0.1 : 0.2; // con la frente muy abajo la mirada se vuelve dura
    const g = u.uGiro.value;
    g.set(damp(g.x, mx * 0.42, 4, dt), damp(g.y, -my * cabeceo + respira, 4, dt), damp(g.z, -mx * 0.045, 3, dt));
    const cx = clamp((mira.x - fx) * 2, -1, 1);
    const cy = clamp((enUtil(mira.y) - 0.66) * 2, -1, 1);
    saltar();
    const alLado = cx * 0.66 * smoothstep(Math.abs(cx), 0.1, 0.5);
    const alAlto = cy * (cy < 0 ? 0.04 : 0.26);
    desvio.set(damp(desvio.x, alLado + salto.x, 14, dt), damp(desvio.y, alAlto + salto.y, 14, dt));
    hacia.set(Math.tan(desvio.x), Math.tan(desvio.y), 0).multiplyScalar(cuadro.distancia).applyQuaternion(camara.quaternion).add(camara.position);
    apuntar(g, hacia, u.uMira.value);
    parpadear(dt);

    // Lente: sigue al cursor, y si nadie la mueve recorre la figura sola. En un celular en vertical solo asoma debajo del dedo: ahí manda la cortina
    const enPortada = !enContacto && d.entra < 0.6 && reloj.value > 2.3;
    if (enPortada && vertical && tactil) {
      if (toca) lente.foco.lerp(cursor, 1 - Math.exp(-dt * 22));
      lente.fuerza = damp(lente.fuerza, toca ? 1 : 0, toca ? 12 : 5, dt);
    } else if (enPortada) {
      const solo = inactivo > (tactil ? 1.4 : 5) && !quieto && !vertical;
      if (solo) {
        const a = ahora * 0.55;
        const meta = new Vector2(0.5 + Math.sin(a) * 0.14, 0.56 + Math.sin(a * 1.7) * 0.2);
        lente.foco.lerp(meta, 1 - Math.exp(-dt * 3));
      } else {
        lente.foco.lerp(cursor, 1 - Math.exp(-dt * 16));
      }
      lente.fuerza = damp(lente.fuerza, solo || ultimoMovimiento > 0 ? 1 : 0, 5, dt);
    } else lente.fuerza = damp(lente.fuerza, 0, 8, dt);
    lente.radio = vertical ? 0.1 : 0.19;
    lente.abrir = enContacto || vertical ? 0 : smoothstep(d.entra, 0.1, 0.92);
    cortina?.avanzar({ dt, ancho, alto, scroll: smoothstep(d.entra, 0.04, 0.72), activa: vertical && !enContacto && (reloj.value > 2.3 || d.entra > 0), deGolpe: vuelve });
    if (cortina) lente.cortina.set(...cortina.forma);
    lente.velo.set((alto - util + altoPie) / alto, vertical && !enContacto ? queda : 0);
    vuelve = false;
    lente.pintar(renderer, dt);

    // Stack: cerrado en el pecho; al entrar se separa y se enciende capa por capa
    const abre = smoothstep(d.entra, 0.55, 1);
    const paso = clamp((d.recorre - 0.04) / 0.92, 0, 0.999) * adentro.capas.length;
    adentro.tiempo.value = ahora;
    adentro.cuerpo.value = lerp(1, 0.24, abre);
    adentro.placas.value = lerp(0.75, 1, abre);
    const escala = lerp(0.72, vertical ? 1.45 : 1.12, abre);
    adentro.pila.scale.setScalar(escala);
    // En vertical la pila sube con el dedo: la placa encendida queda siempre a la vista y la que sigue llega desde abajo
    adentro.pila.position.y = lerp(-29, vertical ? Y_PLACA - (adentro.capas.length - 0.5 - paso) * SEPARA * escala : -38.5, abre);
    adentro.capas.forEach(({ grupo, brillo }, i) => {
      const activa = abre * clamp(1.7 - Math.abs(paso - i - 0.5) * 2.4, 0, 1);
      grupo.position.y = damp(grupo.position.y, (adentro.capas.length - 1 - i) * lerp(1.5, SEPARA, abre), 9, dt);
      grupo.position.z = damp(grupo.position.z, activa * 2.6, 7, dt);
      brillo.value = damp(brillo.value, abre > 0 ? lerp(0.35, activa, abre) : 0.35, 9, dt);
    });
    for (const r of rotulos) {
      const usa = r.estilo === (vertical ? ANCHO_LETRA.ALTA : ANCHO_LETRA.ANCHA) && !enContacto;
      r.fuera.visible = usa;
      r.dentro.visible = usa && d.entra < 0.85;
    }
    pecho.set(0, -26, 0).project(camara);
    lente.centrarApertura(pecho.x * 0.5 + 0.5, pecho.y * 0.5 + 0.5);

    // Acusa el golpe cuando le cae el apellido en los brazos
    const golpe = Math.max(0, reloj.value - 1.32);
    personaje.position.y = adentro.figura.position.y = -0.55 * Math.exp(-golpe * 5) * Math.sin(golpe * 17);

    renderer.shadowMap.needsUpdate = (sombraAlDia = !sombraAlDia) || reloj.value < 2.7;
    dibujar(lente.abrir > 0 || lente.fuerza > 0.01 || lente.asomaCortina || inactivo < 3);
    if (reloj.value > 3.1) adaptar(ms); // en plena entrada no: cambiar la resolución es justo un tirón
  };

  const alCambiarVisibilidad = () => {
    previo = performance.now();
    n = 0;
  };
  document.addEventListener("visibilitychange", alCambiarVisibilidad);

  // Compila todo antes de mostrar. El destino importa: three genera otro programa si se pinta en otro sitio
  encuadrar(0, 0, false, 0.016);
  const programas: Promise<unknown>[] = [];
  const compilar = async (escena: Scene, destino: WebGLRenderTarget) => {
    renderer.setRenderTarget(destino);
    programas.push(renderer.compileAsync(escena, camara));
    renderer.clear(); // de paso, reserva la memoria del lienzo
    await espera();
  };
  await compilar(superficie, lente.superficie);
  await compilar(interior, lente.interior);
  await Promise.all([...programas, lente.compilar(renderer)]);
  await respiro();
  alAvanzar(0.8);

  // Y lo estrena todo tapado: lo primero que se vea ya tiene que ir fluido
  reloj.value = 9;
  lente.abrir = 0.5;
  await estrenar(superficie, () => {
    renderer.shadowMap.needsUpdate = true;
    renderer.setRenderTarget(lente.superficie);
    renderer.render(superficie, camara);
  }, espera);
  alAvanzar(0.9);
  lente.recortar();
  await estrenar(interior, () => {
    renderer.setRenderTarget(lente.interior);
    renderer.render(interior, camara);
  }, espera);
  lente.pintar(renderer, 0.016);
  await espera();
  lente.componer(renderer, 0);
  await espera();
  await calibrar();
  reloj.value = quieto ? 9 : -ANTESALA;
  lente.abrir = 0;
  cuadroId = requestAnimationFrame(pintar);

  return {
    mostrar: () => {
      visible = true;
    },
    destruir: () => {
      cancelAnimationFrame(cuadroId);
      observador.disconnect();
      removeEventListener("pointermove", mover);
      removeEventListener("pointerdown", tocar);
      removeEventListener("pointerup", levantar);
      removeEventListener("pointercancel", levantar);
      cortina?.destruir();
      retirar(1);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
      lente.destruir();
      for (const escena of [superficie, interior]) {
        escena.traverse((o) => {
          if (!("geometry" in o)) return;
          const { geometry, material } = o as Mesh;
          geometry.dispose();
          for (const m of Array.isArray(material) ? material : [material]) m.dispose();
        });
      }
      for (const textura of Object.values(texturas) as Texture[]) textura.dispose();
      renderer.dispose();
    },
  };
}
