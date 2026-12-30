"use client";

import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from "react";
import { IconoBajar } from "@/components/iconos";
import { capas } from "@/content/perfil";
import estilos from "./Dentro.module.css";

const limitar = (n: number) => Math.min(1, Math.max(0, n));

/** Tramo de scroll en el que cada capa del stack está activa. Debe coincidir con el motor 3D. */
const INICIO = 0.04;
const TRAMO = 0.92;
/** Cuánto hay que deslizar el dedo hacia un lado para pasar de capa, en píxeles. */
const DESLIZ = 44;

export function Dentro() {
  const seccion = useRef<HTMLElement>(null);
  const fijo = useRef<HTMLDivElement>(null);
  const dedo = useRef({ x: 0, y: 0 });
  const [capa, setCapa] = useState(0);
  const [abierta, setAbierta] = useState(false);

  useEffect(() => {
    const nodo = seccion.current;
    const marco = fijo.current;
    if (!nodo || !marco) return;
    let pendiente = 0;
    const medir = () => {
      pendiente = 0;
      const { top, height } = nodo.getBoundingClientRect();
      const paso = limitar((-top / (height - marco.offsetHeight) - INICIO) / TRAMO) * capas.length;
      nodo.style.setProperty("--paso", paso.toFixed(3));
      setCapa(Math.min(capas.length - 1, Math.floor(paso)));
      setAbierta(top < innerHeight * 0.3);
    };
    const alMover = () => {
      pendiente ||= requestAnimationFrame(medir);
    };
    alMover();
    addEventListener("scroll", alMover, { passive: true });
    addEventListener("resize", alMover);
    return () => {
      cancelAnimationFrame(pendiente);
      removeEventListener("scroll", alMover);
      removeEventListener("resize", alMover);
    };
  }, []);

  const irA = (indice: number) => {
    const nodo = seccion.current;
    if (!nodo || !fijo.current || indice < 0) return;
    if (indice >= capas.length) return document.getElementById("proyectos")?.scrollIntoView();
    const recorrido = INICIO + (TRAMO * (indice + 0.5)) / capas.length;
    scrollTo({ top: nodo.offsetTop + recorrido * (nodo.offsetHeight - fijo.current.offsetHeight) });
  };

  const tocar = ({ clientX, clientY }: PointerEvent) => {
    dedo.current = { x: clientX, y: clientY };
  };
  const levantar = ({ clientX, clientY, pointerType }: PointerEvent) => {
    const corrido = clientX - dedo.current.x;
    if (pointerType === "mouse" || Math.abs(corrido) < DESLIZ || Math.abs(corrido) < Math.abs(clientY - dedo.current.y)) return;
    irA(capa - Math.sign(corrido));
  };

  return (
    <section id="dentro" ref={seccion} className={estilos.dentro} data-capa={capa} data-abierta={abierta} aria-labelledby="titulo-dentro">
      <div ref={fijo} className={estilos.fijo} onPointerDown={tocar} onPointerUp={levantar}>
        <div className={estilos.encabezado}>
          <h2 id="titulo-dentro">Esto es lo que no se ve</h2>
          <p className={estilos.cuenta} aria-hidden="true">
            {capa + 1} de {capas.length}
          </p>
        </div>
        <div className={estilos.tramos} aria-hidden="true">
          {capas.map(({ nombre }, i) => (
            <span key={nombre} style={{ "--i": i } as CSSProperties} />
          ))}
        </div>
        <ol className={estilos.capas}>
          {capas.map(({ nombre, descripcion, tecnologias }, i) => (
            <li key={nombre} className={estilos.capa} data-activa={i === capa}>
              <h3>
                <button type="button" className={estilos.nombre} onClick={() => irA(i)}>
                  {nombre}
                </button>
              </h3>
              <div className={estilos.detalle}>
                <div>
                  <p className={estilos.descripcion}>{descripcion}</p>
                  <ul className={estilos.tecnologias}>
                    {tecnologias.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </li>
          ))}
        </ol>
        <button type="button" className={estilos.sigue} onClick={() => irA(capa + 1)}>
          <span>
            Sigue: <strong>{capas[capa + 1]?.nombre ?? "los proyectos"}</strong>
          </span>
          <span className="bajar">
            <IconoBajar />
          </span>
        </button>
      </div>
    </section>
  );
}
