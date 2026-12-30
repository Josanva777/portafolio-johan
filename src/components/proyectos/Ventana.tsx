"use client";

import { type CSSProperties, type PointerEvent, type ReactNode, useRef, useState } from "react";
import type { Etapa } from "./planos";
import estilos from "./Ventana.module.css";

interface PropsVentana {
  /** La portada del proyecto. */
  children: ReactNode;
  nombre: string;
  etapas: Etapa[];
}

/** La portada es la superficie; la lente del cursor deja ver el plano de cómo está hecha. */
export function Ventana({ children, nombre, etapas }: PropsVentana) {
  const marco = useRef<HTMLDivElement>(null);
  const [porDentro, setPorDentro] = useState(false);

  const seguir = (e: PointerEvent<HTMLDivElement>) => {
    const nodo = marco.current;
    if (!nodo || e.pointerType === "touch") return;
    const { left, top } = nodo.getBoundingClientRect();
    nodo.style.setProperty("--x", `${e.clientX - left}px`);
    nodo.style.setProperty("--y", `${e.clientY - top}px`);
  };

  return (
    <div className={estilos.conjunto}>
      <div ref={marco} className={estilos.ventana} data-dentro={porDentro} onPointerMove={seguir} onPointerEnter={seguir}>
        {children}
        <div className={estilos.plano} role="group" aria-label={`Cómo está hecho ${nombre} por dentro`}>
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
      </div>
      <button type="button" className={estilos.interruptor} aria-pressed={porDentro} onClick={() => setPorDentro(!porDentro)}>
        <span className={estilos.lupa} aria-hidden="true" />
        {porDentro ? "Ver por fuera" : "Ver por dentro"}
      </button>
    </div>
  );
}
