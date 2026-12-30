// Arma a Johan: mallas + hebras + ojos + aretes.
import {
  BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  type Texture,
  TorusGeometry,
  Vector3,
} from "three";
import type { Aretes, Hebra, Modelo } from "./cargar";
import * as M from "./materiales";

const SEGMENTOS: Record<Hebra, number> = { pelo: 6, rapado: 4, barba: 4, ceja: 3, pestana: 4 };

export interface Texturas {
  piel: Texture;
  relieve: Texture;
  brazoI: Texture;
  brazoD: Texture;
  tinta: Texture;
}

/** Una cinta por instancia. Las hebras vienen barajadas: dibujar solo una fracción sigue cubriendo toda la cabeza. */
export function geometriaDeHebras(datos: Float32Array, segmentos: number, fraccion: number) {
  const base = new InstancedBufferGeometry();
  const puntos: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segmentos; i++) puntos.push(-1, i / segmentos, 0, 1, i / segmentos, 0);
  for (let i = 0; i < segmentos; i++) {
    const a = i * 2;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  base.setAttribute("position", new BufferAttribute(new Float32Array(puntos), 3));
  base.setAttribute("normal", new BufferAttribute(new Float32Array(puntos.map((_, i) => (i % 3 === 2 ? 1 : 0))), 3));
  base.setIndex(indices);
  const buffer = new InstancedInterleavedBuffer(datos, 16);
  ["aA", "aB", "aC", "aD"].forEach((nombre, i) => base.setAttribute(nombre, new InterleavedBufferAttribute(buffer, 3, i * 3)));
  base.setAttribute("aE", new InterleavedBufferAttribute(buffer, 4, 12));
  base.instanceCount = Math.round((datos.length / 16) * fraccion);
  return base;
}

/** Piedra verde y argolla de oro en cada oreja. La cabeza es simétrica: el lado derecho es el izquierdo reflejado. */
function crearAretes({ gema, argolla }: Aretes, u: M.UniformesPersonaje) {
  const eje = new Vector3(0, 0, 1);
  const oro = M.arete(u, "#e2b45a", true);
  const verde = M.arete(u, "#0f8f4a", false);
  return [1, -1].flatMap((lado) => {
    const ubicar = (geometria: BufferGeometry, [px, py, pz]: readonly number[], [nx, ny, nz]: readonly number[], salida = 0) => {
      const n = new Vector3(nx * lado, ny, nz);
      return geometria.applyQuaternion(new Quaternion().setFromUnitVectors(eje, n)).translate(...new Vector3(px * lado, py, pz).addScaledVector(n, salida).toArray());
    };
    const piedra = new CylinderGeometry(0.12, 0.2, 0.09, 9, 1).rotateX(Math.PI / 2);
    return [
      new Mesh(ubicar(piedra.toNonIndexed(), gema.p, gema.n, 0.085), verde),
      new Mesh(ubicar(new TorusGeometry(0.2, 0.026, 8, 28), gema.p, gema.n, 0.04), oro),
      new Mesh(ubicar(new TorusGeometry(argolla.r, 0.07, 12, 40), argolla.p, argolla.eje), oro),
    ];
  });
}

/** Pantalón liso. Solo asoma bajo el ruedo al desplazarse en pantallas altas, para que el torso no quede flotando. */
function crearPantalon() {
  const tela = new MeshStandardMaterial({ color: "#1a202c", roughness: 0.92 });
  const tramo = (arriba: number, abajo: number, alto: number, fondo: number, x: number, y: number) =>
    new Mesh(new CylinderGeometry(arriba, abajo, alto, 28, 1, true).scale(1, 1, fondo).translate(x, y, -5.4), tela);
  return [tramo(13.4, 13.8, 26, 0.53, 0, -72), tramo(7, 6.2, 60, 1, 6.8, -107), tramo(7, 6.2, 60, 1, -6.8, -107)];
}

export function crearPersonaje(modelo: Modelo, texturas: Texturas, u: M.UniformesPersonaje, fraccion: number) {
  const grupo = new Group();
  const { partes, hebras } = modelo;

  const cabeza = new Mesh(partes.cabeza, M.pielDeCabeza(u, texturas.piel, texturas.relieve));
  cabeza.customDepthMaterial = M.profundidadDeCabeza(u);
  grupo.add(
    cabeza,
    new Mesh(partes.Camiseta, M.telaCamiseta(u)),
    new Mesh(partes.CuelloCamisa, M.telaCuello(u)),
    new Mesh(partes.BrazoD, M.pielDeBrazo(u, texturas.brazoD, M.VENTANA_D)),
  );

  // Después de la ropa: así marca solo la piel que de verdad se ve
  const brazoDeLaMano = new Mesh(partes.BrazoI, M.pielDeBrazo(u, texturas.brazoI, M.VENTANA_I));
  brazoDeLaMano.renderOrder = 1;
  grupo.add(brazoDeLaMano, ...crearPantalon());

  const globo = new SphereGeometry(1, 48, 32);
  for (const lado of [-1, 1] as const) grupo.add(new Mesh(globo, M.ojo(u, lado)));

  grupo.add(...crearAretes(modelo.aretes, u));

  // Con menos hebras, cada una se ensancha para cubrir lo mismo.
  u.uAncho.value = Math.min(1.7, 1 / Math.sqrt(fraccion));
  for (const nombre of Object.keys(hebras) as Hebra[]) {
    const escasas = nombre === "ceja" || nombre === "pestana";
    const estilo = M.ESTILO[nombre];
    const malla = new Mesh(geometriaDeHebras(hebras[nombre], SEGMENTOS[nombre], escasas ? 1 : fraccion), M.hebras(escasas ? { ...u, uAncho: { value: 1 } } : u, estilo));
    malla.userData.sinSombra = true;
    grupo.add(malla);
    if (escasas || nombre === "rapado") continue;
    // La sombra no necesita cada pelo: la proyecta una copia rala, con hebras más anchas, que no se ve
    const proyecta = new Mesh(geometriaDeHebras(hebras[nombre], 2, fraccion * 0.3), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    proyecta.geometry.setDrawRange(0, 12);
    proyecta.customDepthMaterial = M.profundidadDeHebras({ ...u, uAncho: { value: u.uAncho.value * 1.8 } }, estilo);
    proyecta.userData.soloSombra = true;
    grupo.add(proyecta);
  }

  grupo.traverse((objeto) => {
    if (!(objeto instanceof Mesh)) return;
    objeto.frustumCulled = false;
    objeto.receiveShadow = !objeto.userData.soloSombra;
    objeto.castShadow = !objeto.userData.sinSombra;
  });
  return grupo;
}
