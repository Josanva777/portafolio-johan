"use client";

import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { IconoJalar } from "@/components/iconos";
import type { Etapa } from "./planos";
import estilos from "./Ventana.module.css";

interface PropsVentana {
  /** La portada del proyecto. */
  children: ReactNode;
  nombre: string;
  etapas: Etapa[];
}

interface Gesto {
  /** Dónde empezó el dedo y dónde estaba la orilla en ese momento. */
  x: number;
  orilla: number;
  ultimaX: number;
  ultimoT: number;
  /** Velocidad horizontal, en píxeles por milisegundo. */
  rapidez: number;
}

/** Lo que puede moverse un dedo sin que deje de ser un toque, en píxeles. */
const TOQUE = 8;
/** Desde esta velocidad manda la dirección del gesto y no el punto donde se soltó. */
const IMPULSO = 0.35;

/** La portada es la superficie y detrás está la arquitectura: con el mouse la descubre una lente; con el dedo, una cortina que se jala. */
export function Ventana({ children, nombre, etapas }: PropsVentana) {
  const marco = useRef<HTMLDivElement>(null);
  const orilla = useRef<HTMLSpanElement>(null);
  const gesto = useRef<Gesto>(null);
  /** El último gesto movió la cortina: el clic que venga con él no cuenta. */
  const jalada = useRef(false);
  const [abierta, setAbierta] = useState(false);

  // La primera vez que se ve entera, la cortina da un tirón: así se entiende que se puede jalar
  useEffect(() => {
    const nodo = marco.current;
    if (!nodo) return;
    const vigia = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada?.isIntersecting) return;
        nodo.dataset.invita = "true";
        vigia.disconnect();
      },
      { threshold: 0.75 },
    );
    vigia.observe(nodo);
    return () => vigia.disconnect();
  }, []);

  const tocar = ({ clientX, timeStamp }: PointerEvent<HTMLDivElement>) => {
    // Con lente la orilla no se dibuja: no hay nada que jalar
    if (!orilla.current?.offsetParent) return;
    jalada.current = false;
    gesto.current = { x: clientX, orilla: orilla.current.offsetLeft, ultimaX: clientX, ultimoT: timeStamp, rapidez: 0 };
  };

  const mover = ({ clientX, clientY, pointerId, pointerType, timeStamp }: PointerEvent<HTMLDivElement>) => {
    const nodo = marco.current;
    if (!nodo) return;
    const g = gesto.current;
    if (!g) {
      if (pointerType === "touch") return;
      const { left, top } = nodo.getBoundingClientRect();
      nodo.style.setProperty("--x", `${clientX - left}px`);
      nodo.style.setProperty("--y", `${clientY - top}px`);
      return;
    }
    if (!jalada.current) {
      if (Math.abs(clientX - g.x) < TOQUE) return;
      jalada.current = true;
      nodo.setPointerCapture(pointerId);
      nodo.dataset.mano = "true";
    }
    if (timeStamp > g.ultimoT) g.rapidez = (clientX - g.ultimaX) / (timeStamp - g.ultimoT);
    g.ultimaX = clientX;
    g.ultimoT = timeStamp;
    nodo.style.setProperty("--orilla", `${Math.min(nodo.clientWidth, Math.max(0, g.orilla + clientX - g.x))}px`);
  };

  const soltar = () => {
    const nodo = marco.current;
    const g = gesto.current;
    gesto.current = null;
    if (!nodo || !g || !jalada.current) return;
    const enLaMitad = g.orilla + g.ultimaX - g.x < nodo.clientWidth / 2;
    setAbierta(Math.abs(g.rapidez) > IMPULSO ? g.rapidez < 0 : enLaMitad);
    nodo.style.removeProperty("--orilla");
    delete nodo.dataset.mano;
  };

  /** El toque se atiende en el clic y no al soltar: el dedo que solo frena el scroll no hace clic. */
  const alternar = () => {
    if (!jalada.current && orilla.current?.offsetParent) setAbierta(!abierta);
  };

  return (
    <div className={estilos.conjunto}>
      <div
        ref={marco}
        className={estilos.ventana}
        data-abierta={abierta}
        onPointerEnter={mover}
        onPointerDown={tocar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onClick={alternar}
      >
        {children}
        <div className={estilos.plano} role="group" aria-label={`Arquitectura de ${nombre}`}>
          <ol className={estilos.etapas}>
            {etapas.map(({ titulo, piezas }, i) => (
              <li key={titulo} className={estilos.etapa} style={{ "--ramas": Math.max(piezas.length, etapas[i + 1]?.piezas.length ?? 1) } as CSSProperties}>
                <p className={estilos.titulo}>{titulo}</p>
                <ul>
                  {piezas.map(({ nombre: pieza, nota }) => (
                    <li key={pieza} className={estilos.pieza}>
                      <strong>{pieza}</strong>
                      <span>{nota}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
        <span className={estilos.aro} aria-hidden="true" />
        <span ref={orilla} className={estilos.orilla} aria-hidden="true">
          <span>
            <IconoJalar />
          </span>
        </span>
      </div>
      <button type="button" className={estilos.interruptor} onClick={() => setAbierta(!abierta)}>
        <span className={estilos.lupa} aria-hidden="true" />
        {abierta ? "Volver a la portada" : "Ver la arquitectura"}
      </button>
    </div>
  );
}
