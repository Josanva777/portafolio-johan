// La cortina: en una pantalla vertical no hay cursor que mueva la lente, así que el interior asoma por la derecha y se jala con el dedo.
// Al bajar, el scroll la cierra sobre toda la pantalla.
import { MathUtils } from "three";

const { clamp, damp, lerp } = MathUtils;

/** Lugares del borde, en fracción del ancho de la pantalla. A su derecha se ve el interior. */
const LUGAR = { FUERA: 1.35, CERRADA: 1.08, REPOSO: 0.7, ABIERTA: -0.32 } as const;
/** Cada cuánto da un tirón sola, en segundos, hasta que alguien la mueve. */
const INVITA = 4.2;
/** Lo que el tirador nunca se acerca al borde de la pantalla, en píxeles. */
const ORILLA = 34;

interface Jalon {
  dedo: number;
  x: number;
  y: number;
  desde: number;
  /** Ya se sabe que el movimiento es hacia los lados y no scroll. */
  firme: boolean;
  velocidad: number;
  cuando: number;
}

/** Un punto que llega a su meta con inercia, como un líquido. */
class Resorte {
  velocidad = 0;
  constructor(public valor: number) {}

  ir(meta: number, fuerza: number, freno: number, dt: number) {
    // Dos pasos cortos: con uno solo, un cuadro largo lo haría rebotar de más
    for (let i = 0; i < 2; i++) {
      this.velocidad += ((meta - this.valor) * fuerza - this.velocidad * freno) * (dt / 2);
      this.valor += this.velocidad * (dt / 2);
    }
  }

  posar(valor: number) {
    this.valor = valor;
    this.velocidad = 0;
  }
}

export interface PasoCortina {
  dt: number;
  /** Cuánto la cierra el scroll, de 0 a 1. */
  scroll: number;
  /** Falso mientras no debe verse: durante la entrada y en contacto. */
  activa: boolean;
  /** Llega de golpe a su lugar: la escena acaba de volver a verse. */
  deGolpe: boolean;
  ancho: number;
  alto: number;
}

export class Cortina {
  private borde = new Resorte(LUGAR.FUERA);
  private punta = new Resorte(LUGAR.FUERA);
  private altura = 0.3;
  private deseo: number = LUGAR.REPOSO;
  private jalon: Jalon | null = null;
  private usada = false;
  private reloj = 0;
  private invitacion = 1.6;
  private ancho = 1;
  private escuchas = new AbortController();
  private boton: HTMLButtonElement | null;

  /** `portada` recibe los gestos y `fila` es la que lleva el tirador con sus dos nombres. */
  constructor(
    private portada: HTMLElement,
    private fila: HTMLElement,
    private quieto: boolean,
  ) {
    this.boton = fila.querySelector("button");
    const { signal } = this.escuchas;
    portada.addEventListener("pointerdown", this.tomar, { signal });
    portada.addEventListener("pointermove", this.jalar, { signal });
    portada.addEventListener("pointerup", this.soltar, { signal });
    portada.addEventListener("pointercancel", this.soltar, { signal });
    this.boton?.addEventListener("click", () => this.pedir(this.deseo > 0.4 ? LUGAR.ABIERTA : LUGAR.REPOSO), { signal });
  }

  /** Borde, punta y altura de la punta: lo que necesita la lente para dibujarla. */
  get forma(): [number, number, number] {
    return [this.borde.valor, this.punta.valor, this.altura];
  }

  private fijar(lugar: number) {
    this.deseo = lugar;
    this.boton?.setAttribute("aria-pressed", String(lugar < 0.4));
  }

  /** Alguien la movió: ya no hace falta invitar. */
  private pedir(lugar: number) {
    this.usada = true;
    this.fijar(lugar);
  }

  private tomar = (e: PointerEvent) => {
    // Sin cortina a la vista (en horizontal, o mientras entra la escena) no hay nada que jalar
    if (this.jalon || e.button || this.fila.dataset.lista !== "true" || (e.target as Element).closest("a")) return;
    this.jalon = { dedo: e.pointerId, x: e.clientX, y: e.clientY, desde: clamp(this.punta.valor, 0, 1), firme: false, velocidad: 0, cuando: e.timeStamp };
  };

  private jalar = (e: PointerEvent) => {
    const j = this.jalon;
    if (!j || e.pointerId !== j.dedo) return;
    const corrido = e.clientX - j.x;
    if (!j.firme) {
      if (Math.abs(corrido) < 6 || Math.abs(corrido) < Math.abs(e.clientY - j.y)) return;
      j.firme = true;
      // Desde acá el gesto es de la cortina aunque el dedo se salga; de paso, al soltar no cuenta como toque en el botón
      this.portada.setPointerCapture(j.dedo);
    }
    const nuevo = clamp(j.desde + corrido / this.ancho, -0.1, 1.1);
    const dt = Math.max(1, e.timeStamp - j.cuando) / 1000;
    j.velocidad = lerp(j.velocidad, (nuevo - this.deseo) / dt, 0.4);
    j.cuando = e.timeStamp;
    j.y = e.clientY;
    this.pedir(nuevo);
  };

  private soltar = (e: PointerEvent) => {
    const j = this.jalon;
    if (!j || e.pointerId !== j.dedo) return;
    this.jalon = null;
    if (!j.firme) return;
    // Con impulso sigue de largo; cerca de una orilla, termina de llegar
    const impulso = e.timeStamp - j.cuando > 90 ? 0 : j.velocidad * 0.16;
    const llega = this.deseo + impulso;
    this.pedir(llega < 0.16 ? LUGAR.ABIERTA : llega > 0.9 ? LUGAR.CERRADA : llega);
  };

  private bordeEn(altura: number) {
    const t = (altura - this.altura) * 4.5;
    return lerp(this.borde.valor, this.punta.valor, Math.exp(-t * t));
  }

  avanzar({ dt, scroll, activa, deGolpe, ancho, alto }: PasoCortina) {
    this.ancho = ancho;
    if (activa) this.reloj += dt;
    // Al volver arriba la espera el personaje entero
    if (scroll === 1 && !this.jalon && this.deseo !== LUGAR.REPOSO) this.fijar(LUGAR.REPOSO);
    const { top, height } = this.fila.getBoundingClientRect();
    const tirador = 1 - (top + height / 2) / alto;
    const firme = this.jalon?.firme ?? false;
    const vaiven = this.quieto || firme || this.usada ? 0 : Math.sin(this.reloj * 1.3) * 0.008;
    const meta = activa ? lerp(this.deseo + vaiven, LUGAR.ABIERTA, scroll) : LUGAR.FUERA;

    if (deGolpe || !activa) {
      this.borde.posar(meta);
      this.punta.posar(meta);
    } else {
      this.borde.ir(meta, 62, this.quieto ? 16 : 11, dt);
      this.punta.ir(meta, firme ? 520 : 120, firme ? 40 : this.quieto ? 22 : 9.5, dt);
      if (!this.usada && !this.quieto && !scroll && !this.jalon && this.reloj > this.invitacion) {
        this.invitacion = this.reloj + INVITA;
        this.punta.velocidad -= 2.1;
      }
    }
    if (firme && this.jalon) this.altura = damp(this.altura, 1 - this.jalon.y / alto, 16, dt);
    else if (Math.abs(this.punta.valor - this.borde.valor) < 0.006 || scroll) this.altura = tirador;

    // Al cerrarla con el scroll el tirador se va con ella; si la mueve el dedo, nunca se sale de la pantalla
    const x = this.bordeEn(tirador) * ancho;
    const orilla = lerp(ORILLA, -ancho, Math.min(1, scroll * 4));
    this.fila.style.setProperty("--x", `${clamp(x, orilla, ancho - ORILLA).toFixed(1)}px`);
    this.fila.dataset.lista = String(activa);
  }

  destruir() {
    this.escuchas.abort();
    delete this.fila.dataset.lista;
  }
}
