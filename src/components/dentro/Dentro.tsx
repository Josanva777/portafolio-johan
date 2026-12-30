"use client";

import { useEffect, useRef } from "react";
import { capas } from "@/content/perfil";
import estilos from "./Dentro.module.css";

const limitar = (n: number) => Math.min(1, Math.max(0, n));

/** Tramo de scroll en el que cada capa del stack está activa. Debe coincidir con el motor 3D. */
const INICIO = 0.04;
const TRAMO = 0.92;

export function Dentro() {
  const seccion = useRef<HTMLElement>(null);

  useEffect(() => {
    const nodo = seccion.current;
    if (!nodo) return;
    let pendiente = 0;
    const medir = () => {
      pendiente = 0;
      const { top, height } = nodo.getBoundingClientRect();
      const recorrido = limitar(-top / (height - innerHeight));
      nodo.dataset.capa = String(Math.floor(limitar((recorrido - INICIO) / TRAMO) * 0.999 * capas.length));
      nodo.dataset.abierta = String(top < innerHeight * 0.3);
    };
    const alMover = () => {
      pendiente ||= requestAnimationFrame(medir);
    };
    medir();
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
    if (!nodo) return;
    const recorrido = INICIO + (TRAMO * (indice + 0.5)) / capas.length;
    scrollTo({ top: nodo.offsetTop + recorrido * (nodo.offsetHeight - innerHeight) });
  };

  return (
    <section id="dentro" ref={seccion} className={estilos.dentro} data-capa="0" data-abierta="false" aria-labelledby="titulo-dentro">
      <div className={estilos.fijo}>
        <h2 id="titulo-dentro" className={estilos.titulo}>
          Esto es lo que no se ve
        </h2>
        <ol className={estilos.capas}>
          {capas.map(({ nombre, descripcion, tecnologias }, i) => (
            <li key={nombre} className={estilos.capa}>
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
      </div>
    </section>
  );
}
