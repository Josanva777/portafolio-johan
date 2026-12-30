"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { insistir } from "@/three/insistir";
import type { Motor } from "@/three/motor";
import estilos from "./Escenario.module.css";

const ESTADO = { CARGANDO: "cargando", LISTO: "listo", SIN_3D: "sin-3d" } as const;
type Estado = (typeof ESTADO)[keyof typeof ESTADO];

interface Props {
  /** Lo que tapa la escena mientras carga. */
  children: ReactNode;
}

export function Escenario({ children }: Props) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [estado, setEstado] = useState<Estado>(ESTADO.CARGANDO);

  useEffect(() => {
    const canvas = lienzo.current;
    if (!canvas) return;
    const control = new AbortController();
    let motor: Motor | undefined;

    const iniciar = async () => {
      try {
        const { crearMotor } = await insistir(control.signal, () => import("@/three/motor"));
        motor = await crearMotor({ lienzo: canvas, senal: control.signal, alAvanzar: (parte) => window.dibujo?.avanzar(parte) });
        if (control.signal.aborted) return motor.destruir();
        if (window.dibujo) await window.dibujo.abrir(motor.mostrar);
        else motor.mostrar();
        setEstado(ESTADO.LISTO);
      } catch (error) {
        if (control.signal.aborted) return;
        console.error("No se pudo iniciar la escena 3D", error);
        window.dibujo?.soltar();
        setEstado(ESTADO.SIN_3D);
      }
    };
    // En desarrollo React monta dos veces seguidas: con esta espera no se arma un motor de más
    const espera = setTimeout(iniciar);

    return () => {
      clearTimeout(espera);
      control.abort();
      motor?.destruir();
    };
  }, []);

  return (
    <div className={estilos.escenario} data-estado={estado} aria-hidden="true">
      <canvas ref={lienzo} className={estilos.lienzo} />
      <div className={estilos.cortina}>{children}</div>
    </div>
  );
}
