// Vuelve a fotografiar los proyectos: `npm run portadas` (todos) o `npm run portadas -- allure sigp`.
// Con `allure=http://localhost:3000` la foto sale de esa dirección: sirve para una versión que aún no se publica.
// Abre cada sitio en un Chrome sin ventana, en computador y en celular, y reemplaza sus portadas.
// Si un sitio no responde, se conserva la portada que ya había.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * `ancha` y `movil` ajustan el encuadre de cada foto: `ancho` y `alto` de la ventana, `desde` (selector que se busca
 * antes de disparar) e `y` (cuánto se baja desde ahí). `quieto` pide la página sin movimiento: así un carrusel sale
 * siempre en su primera imagen. `hora` pone el reloj de la página en ese momento: sin ella, un negocio que muestra si
 * está abierto saldría cerrado según el día en que se tome la foto.
 */
const PROYECTOS = {
  sigp: { url: "http://localhost:8000/" }, // solo existe en local: hay que tenerlo corriendo
  escuela: { url: "https://escuela-riqueza.vercel.app/", movil: { y: 186 } },
  allure: { url: "https://allure-boutique-three.vercel.app/", ancha: { alto: 926 }, movil: { alto: 790, y: 92 } },
  meraqui: { url: "https://meraqui-fashion.vercel.app/", quieto: true, ancha: { alto: 1000 }, movil: { y: 150 } },
  "casa-angel": { url: "https://casaangel.vercel.app/", hora: "2027-01-08T19:30:00-05:00", quieto: true, movil: { alto: 935, y: 418 } },
};

const FORMATOS = {
  ancha: { sufijo: "", ancho: 1440, alto: 900, y: 0, razon: 10 / 16, pixeles: 1800, mobile: false },
  movil: { sufijo: "-movil", ancho: 390, alto: 844, y: 0, razon: 513 / 390, pixeles: 780, mobile: true },
};

const ESPERA = 3500; // lo que tardan en asentarse las animaciones de entrada
const DESTINO = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/components/proyectos/portadas");
const NAVEGADORES = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
];

// Las pestañas de fondo congelan sus animaciones: cada foto necesita su página activa
const BANDERAS = ["--hide-scrollbars", "--no-first-run", "--lang=es-CO", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"];

const dormir = (ms) => new Promise((listo) => setTimeout(listo, ms));
/** Un tope de tiempo que no deja el proceso abierto cuando ya no hace falta. */
const tope = (ms) => new Promise((listo) => setTimeout(listo, ms).unref());

/** Corre dentro de la página, antes que su código: el reloj arranca en `hora` y sigue andando. */
const ponerHora = (hora) => `{
  const Real = Date, desfase = Real.parse(${JSON.stringify(hora)}) - Real.now();
  globalThis.Date = class extends Real {
    constructor(...partes) {
      if (partes.length) super(...partes);
      else super(Real.now() + desfase);
    }
    static now() {
      return Real.now() + desfase;
    }
  };
}`;

async function abrirNavegador() {
  const ejecutable = NAVEGADORES.find((ruta) => ruta && existsSync(ruta));
  if (!ejecutable) throw new Error("No encontré Chrome ni Edge. Indica la ruta en la variable CHROME.");
  const perfil = mkdtempSync(path.join(tmpdir(), "portadas-"));
  const proceso = spawn(ejecutable, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${perfil}`, ...BANDERAS, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const direccion = await new Promise((listo, falla) => {
    let texto = "";
    proceso.on("exit", () => falla(new Error("El navegador se cerró antes de empezar.")));
    proceso.stderr.on("data", (trozo) => {
      texto += trozo;
      const [, url] = /listening on (ws:\S+)/.exec(texto) ?? [];
      if (url) listo(url);
    });
  });

  const canal = new WebSocket(direccion);
  await new Promise((listo) => canal.addEventListener("open", listo, { once: true }));
  const pendientes = new Map();
  const oyentes = new Set();
  let numero = 0;
  canal.addEventListener("message", ({ data }) => {
    const mensaje = JSON.parse(data);
    const espera = pendientes.get(mensaje.id);
    if (!espera) return oyentes.forEach((oyente) => oyente(mensaje));
    pendientes.delete(mensaje.id);
    if (mensaje.error) espera.falla(new Error(mensaje.error.message));
    else espera.listo(mensaje.result);
  });

  const enviar = (method, params = {}, sessionId = undefined) =>
    new Promise((listo, falla) => {
      pendientes.set(++numero, { listo, falla });
      canal.send(JSON.stringify({ id: numero, method, params, sessionId }));
    });
  const cerrar = async () => {
    const salida = new Promise((listo) => proceso.once("exit", listo));
    await enviar("Browser.close").catch(() => {});
    await salida;
    rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  };
  return { enviar, oyentes, cerrar };
}

async function fotografiar({ enviar, oyentes }, url, { ancho, alto, desde, y, razon, pixeles, mobile, quieto, hora }) {
  const { targetId } = await enviar("Target.createTarget", { url: "about:blank", newWindow: true });
  const { sessionId } = await enviar("Target.attachToTarget", { targetId, flatten: true });
  const pedir = (method, params) => enviar(method, params, sessionId);
  try {
    await Promise.all([pedir("Page.enable"), pedir("Network.enable"), pedir("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: pixeles / ancho, mobile })]);
    if (quieto) await pedir("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    if (hora) await pedir("Page.addScriptToEvaluateOnNewDocument", { source: ponerHora(hora) });
    let estado = 0;
    const cargada = new Promise((listo) => {
      oyentes.add(function oyente({ method, params, sessionId: origen }) {
        if (origen !== sessionId) return;
        if (method === "Network.responseReceived" && params.type === "Document" && !estado) estado = params.response.status;
        if (method === "Page.loadEventFired") {
          oyentes.delete(oyente);
          listo();
        }
      });
    });
    const { errorText } = await pedir("Page.navigate", { url });
    if (errorText) throw new Error("no responde");
    await Promise.race([cargada, tope(25_000)]);
    if (estado !== 200) throw new Error(`respondió ${estado}`);
    await dormir(ESPERA);
    let inicio = y;
    if (desde) {
      const { result } = await pedir("Runtime.evaluate", { expression: `(() => { const n = document.querySelector(${JSON.stringify(desde)}); n.scrollIntoView({ behavior: "instant" }); return n.getBoundingClientRect().top + scrollY; })()` });
      inicio += Math.round(result.value);
      await dormir(1200);
    }
    // La insignia de desarrollo de Next, cuando la foto sale de una versión local
    await pedir("Runtime.evaluate", { expression: `document.querySelector("nextjs-portal")?.remove()` });
    const { data } = await pedir("Page.captureScreenshot", { format: "webp", quality: 86, clip: { x: 0, y: inicio, width: ancho, height: Math.round(ancho * razon), scale: 1 } });
    return Buffer.from(data, "base64");
  } finally {
    await enviar("Target.closeTarget", { targetId });
  }
}

const pedidos = process.argv.slice(2).map((texto) => {
  const [id, ...direccion] = texto.split("=");
  return { id, direccion: direccion.join("=") };
});
const desconocido = pedidos.find(({ id }) => !(id in PROYECTOS));
if (desconocido) throw new Error(`No conozco «${desconocido.id}». Proyectos: ${Object.keys(PROYECTOS).join(", ")}`);

const navegador = await abrirNavegador();
try {
  // De a una: el vestido de Allure y el fuego de Casa Ángel bajan de calidad si tienen que compartir la gráfica
  for (const { id, direccion } of pedidos.length ? pedidos : Object.keys(PROYECTOS).map((id) => ({ id }))) {
    const { url, quieto = false, hora, ...ajustes } = PROYECTOS[id];
    try {
      const fotos = [];
      for (const [nombre, formato] of Object.entries(FORMATOS)) {
        fotos.push([formato.sufijo, await fotografiar(navegador, direccion || url, { ...formato, ...ajustes[nombre], quieto, hora })]);
      }
      for (const [sufijo, foto] of fotos) writeFileSync(path.join(DESTINO, `${id}${sufijo}.webp`), foto);
      console.log(`✓ ${id}`);
    } catch (error) {
      console.log(`– ${id}: ${error.message}. Queda la portada anterior.`);
      process.exitCode = 1;
    }
  }
} finally {
  await navegador.cerrar();
}
