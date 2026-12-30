// Encuadre de la portada según la pantalla. Lo usan el motor 3D y el dibujo de la carga: por eso uno cae justo sobre el otro.
import type { AnchoLetra } from "./letras";

export interface MedidaNombre {
  /** Largo de la palabra y alto de las mayúsculas, en tamaños de letra. */
  ancho: number;
  mayuscula: number;
}

export interface Portada {
  vertical: boolean;
  /** Centímetros que caben a lo alto, a la distancia del personaje. */
  visible: number;
  distancia: number;
  /** Altura a la que mira la cámara. */
  centro: number;
  /** Tamaño de letra del nombre y altura de su base, sobre la pared. */
  em: number;
  yNombre: number;
}

/** La página la copia como texto (Trazo.tsx) para medir antes de que cargue React: no puede usar nada de afuera. */
export function encuadrarPortada(ancho: number, alto: number, pie: number, nombres: Record<AnchoLetra, MedidaNombre>): Portada {
  const parte = (v: number) => Math.min(1, Math.max(0, v));
  const aspecto = ancho / alto;
  const vertical = aspecto < 1.25;
  // En vertical el nombre sube por encima de la cabeza y el personaje se apoya en el panel de texto
  const arriba = 72 / alto;
  const abajo = pie / alto;
  // En horizontal: más aire si la pantalla es bajita (celular acostado) y más arriba si es angosta (4:3)
  const bajita = parte((560 - alto) / 170);
  const angosta = parte((1.6 - aspecto) / 0.27);
  const visible = vertical ? Math.max(71 / Math.max(0.4, 1 - arriba - abajo), 43 / aspecto) : 78 + 14 * bajita;
  const distancia = visible / 2 / Math.tan((11 * Math.PI) / 180);
  const acostado = -9.2 - 3.6 * angosta;
  const centro = vertical ? 25 + visible * (arriba - 0.5) : acostado + (-8.5 - acostado) * bajita;
  const nombre = nombres[vertical ? "alta" : "ancha"];
  const enPared = (visible * aspecto * (distancia + 26)) / distancia;
  const em = Math.min((enPared * 0.94) / nombre.ancho, vertical ? 19 : 34);
  return { vertical, visible, distancia, centro, em, yNombre: vertical ? 15.5 : 12.6 - em * nombre.mayuscula * 0.5 };
}
