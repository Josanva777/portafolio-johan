// Estreno de la escena sin tirones. La primera vez que algo se dibuja, la gráfica tiene que recibirlo y prepararlo:
// todo junto la congelaba un cuarto de segundo. De a poco, y esperando que termine cada tanda, la animación de la carga sigue corriendo.
import { InstancedBufferGeometry, type Mesh, type Object3D, type Scene, Texture, TextureLoader } from "three";
import { insistir } from "./insistir";

const cancelar = (senal: AbortSignal) => {
  if (senal.aborted) throw new DOMException("Cancelado", "AbortError");
};

/** Le devuelve el turno a la página entre dos trabajos largos. */
export const crearRespiro = (senal: AbortSignal) => async () => {
  await new Promise((sigue) => setTimeout(sigue));
  cancelar(senal);
};

/** Espera a que la gráfica termine todo lo pedido, sin bloquear la página. */
export const crearEspera = (gl: WebGL2RenderingContext, senal: AbortSignal) => async () => {
  const marca = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const canal = new MessageChannel();
  await new Promise<void>((sigue) => {
    canal.port1.onmessage = () => {
      if (marca && !senal.aborted && !gl.isContextLost() && gl.getSyncParameter(marca, gl.SYNC_STATUS) !== gl.SIGNALED) canal.port2.postMessage(0);
      else sigue();
    };
    canal.port2.postMessage(0);
  });
  canal.port1.close();
  gl.deleteSync(marca);
  cancelar(senal);
};

/** Los navegadores de Apple anteriores al 17 no respetan el orden de filas al decodificar aparte: ahí se carga como imagen común. En un iPhone todos usan el del sistema. */
const decodificaAparte = () => {
  const [, sistema, safari] = /CPU (?:iPhone )?OS (\d+)|Version\/(\d+).*Safari/.exec(navigator.userAgent) ?? [];
  return typeof createImageBitmap === "function" && Number(sistema ?? safari ?? 99) >= 17;
};

/** Trae la imagen ya decodificada: si no, la decodifica la gráfica de golpe, justo al estrenarla. */
export const traerTextura = (direccion: string, senal: AbortSignal) =>
  insistir(senal, async () => {
    if (!decodificaAparte()) return new TextureLoader().loadAsync(direccion);
    const respuesta = await fetch(direccion, { signal: senal });
    if (!respuesta.ok) throw new Error(`No se pudo cargar ${direccion}: ${respuesta.status}`);
    const textura = new Texture(await createImageBitmap(await respuesta.blob(), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" }));
    textura.flipY = false;
    textura.needsUpdate = true;
    return textura;
  });

const vertices = ({ geometry }: Mesh) => geometry.getAttribute("position").count * (geometry instanceof InstancedBufferGeometry ? geometry.instanceCount : 1);

/** Dibuja las piezas visibles de una escena por tandas: las grandes solas, las chicas de a varias. */
export async function estrenar(escena: Scene, dibujar: () => void, espera: () => Promise<void>) {
  const tandas: Object3D[][] = [];
  let cabe = 0;
  escena.traverseVisible((o) => {
    if (!("geometry" in o)) return;
    const peso = vertices(o as Mesh) + 6000;
    if (peso > cabe) {
      tandas.push([]);
      cabe = 36_000;
    }
    tandas.at(-1)!.push(o);
    cabe -= peso;
  });
  const ver = (piezas: Object3D[], visible: boolean) => piezas.forEach((o) => (o.visible = visible));
  ver(tandas.flat(), false);
  for (const tanda of tandas) {
    ver(tanda, true);
    dibujar();
    await espera();
    ver(tanda, false);
  }
  ver(tandas.flat(), true);
}
