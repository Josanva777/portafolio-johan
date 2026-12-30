// Hacia dónde miran los ojos. Los dos apuntan al mismo punto y se descuenta lo que ya giró la cabeza: por eso llegan primero,
// vuelven al centro cuando la cabeza los alcanza y sostienen la mirada aunque él respire.
import { Euler, MathUtils, Quaternion, type Vector2, Vector3 } from "three";

const { clamp } = MathUtils;

/** Eje del cuello (el mismo de `GIRO`, en glsl.ts) y punto medio entre los dos ojos, en cm. */
const CUELLO = new Vector3(0, -11.5, -6);
const ENTRE_OJOS = new Vector3(0, 2.94, 3.64);
/** Hasta dónde giran los ojos dentro de la cara (tangente del ángulo). Más allá, el iris se mete en la punta. */
const TOPE_LADO = 0.3;
const TOPE_ABAJO = -0.15;
const TOPE_ARRIBA = 0.13;

const angulos = new Euler();
const cabeza = new Quaternion();
const linea = new Vector3();

/** Deja en `mira` (el valor de `uMira`) lo que hay que girar los ojos para que apunten a `hacia`, con la cabeza en `giro`. */
export function apuntar(giro: Vector3, hacia: Vector3, mira: Vector2) {
  cabeza.setFromEuler(angulos.set(giro.y, giro.x, giro.z, "YXZ"));
  linea.copy(ENTRE_OJOS).sub(CUELLO).applyQuaternion(cabeza).add(CUELLO);
  linea.subVectors(hacia, linea).applyQuaternion(cabeza.invert());
  const fondo = Math.max(linea.z, 1);
  mira.set(clamp(linea.x / fondo, -TOPE_LADO, TOPE_LADO), clamp(linea.y / fondo, TOPE_ABAJO, TOPE_ARRIBA));
}
