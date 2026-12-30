import { preload } from "react-dom";
import { encuadrarPortada } from "@/three/encuadre";
import { arrancar } from "./arrancar";
import estilos from "./Escenario.module.css";
import { pintor } from "./pintor";

// Van escritas dentro de la página: así el dibujo empieza con el primer pintado y no espera a que baje el resto del código
const codigo = JSON.stringify(`(${pintor})(self)`).replace(/</g, "\\u003c");
const guion = `(${arrancar})(${codigo},${encuadrarPortada},"/modelo/trazo.json")`;

/** Lo que pide el motor 3D: empieza a bajar con la página, sin esperar al código que lo usa. */
const ESCENA = ["johan.bin", "letras.json", "piel.webp", "relieve.webp", "brazo-i.webp", "brazo-d.webp", "tinta.webp"];

/** Lo que se ve mientras carga la escena 3D: el nombre y el retrato dibujándose a línea. */
export function Trazo() {
  for (const archivo of ESCENA) preload(`/modelo/${archivo}`, { as: "fetch", crossOrigin: "anonymous", fetchPriority: "low" });
  return (
    <>
      {/* Al ceder el lienzo, el navegador le escribe sus medidas antes de que React lo lea */}
      <canvas className={estilos.trazo} suppressHydrationWarning />
      <script dangerouslySetInnerHTML={{ __html: guion }} />
    </>
  );
}
