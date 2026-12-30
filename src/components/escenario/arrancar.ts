// Arranca el dibujo de la carga apenas llega la página, antes de que React despierte.
import type { encuadrarPortada } from "@/three/encuadre";
import type { Aviso, DatosTrazo, MedidasTrazo, PedidoTrazo } from "./pintor";

export interface DibujoDeCarga {
  /** Cuánto va de la carga, de 0 a 1. */
  avanzar: (parte: number) => void;
  /** Termina el dibujo y abre la lente. `alAbrir` se llama justo cuando la escena empieza a verse. */
  abrir: (alAbrir: () => void) => Promise<void>;
  /** Lo deja donde vaya: la cortina se desvanece y listo. */
  soltar: () => void;
}

declare global {
  interface Window {
    dibujo?: DibujoDeCarga;
  }
}

/** Se copia como texto en la página (Trazo.tsx): no puede usar nada de afuera. */
export function arrancar(codigo: string, encuadrar: typeof encuadrarPortada, direccion: string) {
  const cortina = document.currentScript?.parentElement;
  const lienzo = cortina?.querySelector("canvas");
  if (!cortina || !lienzo || !("transferControlToOffscreen" in lienzo) || !window.Worker) return; // queda la cortina lisa

  const hilo = new Worker(URL.createObjectURL(new Blob([codigo], { type: "text/javascript" })));
  let empezo = false;
  let fallo = false;
  hilo.onerror = () => {
    fallo = true;
  };
  const decir = (pedido: PedidoTrazo, cede: Transferable[] = []) => hilo.postMessage(pedido, cede);

  const medir = (datos: DatosTrazo): MedidasTrazo => {
    const [ancho, alto] = [lienzo.clientWidth, lienzo.clientHeight];
    // Con las barras del navegador a la vista, la portada es más baja que el lienzo
    const util = Math.min(alto, document.getElementById("inicio")?.offsetHeight ?? alto);
    const pie = document.getElementById("pie-heroe");
    const p = encuadrar(ancho, util, pie?.offsetHeight ?? 200, datos.nombre);
    const escala = util / p.visible;
    const enPared = (escala * p.distancia) / (p.distancia + 26);
    return {
      ancho,
      alto,
      densidad: Math.min(devicePixelRatio, 2, Math.sqrt(4.7e6 / (ancho * alto))),
      estilo: p.vertical ? "alta" : "ancha",
      escala,
      distancia: p.distancia,
      centro: p.centro,
      em: p.em * enPared,
      medio: util / 2,
      piso: p.vertical && pie ? util - pie.offsetHeight + (document.getElementById("cortina")?.offsetHeight ?? 0) : 0,
      base: util / 2 - (p.yNombre - p.centro) * enPared,
    };
  };

  let datos: DatosTrazo;
  let previas = "";
  const observador = new ResizeObserver(() => {
    const medidas = medir(datos);
    const huella = JSON.stringify(medidas);
    if (huella === previas || !medidas.ancho) return;
    previas = huella;
    if (empezo) return decir({ medidas });
    const hoja = lienzo.transferControlToOffscreen();
    decir({ lienzo: hoja, datos, medidas, quieto: matchMedia("(prefers-reduced-motion: reduce)").matches }, [hoja]);
    empezo = true;
  });
  const pagina = new Promise((sigue) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", sigue, { once: true }) : sigue(0)));
  Promise.all([fetch(direccion).then((r) => r.json()), pagina]).then(([leidos]) => {
    datos = leidos;
    observador.observe(lienzo);
    const pie = document.getElementById("pie-heroe");
    if (pie) observador.observe(pie);
  }, console.warn);

  // Si la persona baja antes de tiempo, el dibujo se aparta: en contacto quedaría detrás del texto
  const lejos = () => scrollY > innerHeight * 0.6;
  const apartar = () => {
    lienzo.style.opacity = lejos() ? "0" : "";
  };
  addEventListener("scroll", apartar, { passive: true });

  const soltar = () => {
    removeEventListener("scroll", apartar);
    observador.disconnect();
    hilo.terminate();
    empezo = false;
  };
  window.dibujo = {
    avanzar: (parte) => decir({ parte: Math.min(parte, 0.99) }),
    soltar,
    abrir: (alAbrir) =>
      new Promise((listo) => {
        let abierta = false;
        const mostrar = () => {
          clearTimeout(vigia);
          if (!abierta) alAbrir();
          abierta = true;
        };
        const terminar = () => {
          soltar();
          mostrar();
          listo();
        };
        // Pase lo que pase, la carga termina: con el dibujo trabado o la pestaña oculta, la escena aparece sin lente
        const vigia = setTimeout(terminar, 5000);
        // Sin dibujo, o lejos de la portada, la escena aparece sin más vueltas
        if (!empezo || fallo || lejos()) return terminar();
        hilo.onerror = terminar;
        hilo.onmessage = ({ data }: MessageEvent<Aviso>) => {
          if (data === "abre") mostrar();
          else if (data === "fin") terminar();
          else {
            cortina.style.background = "none";
            decir({ abrir: true });
          }
        };
        decir({ parte: 1 });
      }),
  };
}
