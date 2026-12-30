"use client";

import { useEffect, useRef } from "react";
import { IconoSubir, IconoWhatsapp } from "@/components/iconos";
import { perfil } from "@/content/perfil";
import estilos from "./Muelle.module.css";

const ZONA = {
  INICIO: "inicio",
  MEDIO: "medio",
  CONTACTO: "contacto",
} as const;

type Zona = (typeof ZONA)[keyof typeof ZONA];

/**
 * Navegación flotante. La barra acompaña el recorrido y se retira en contacto;
 * el botón de subir queda siempre a mano y al final se abre con su texto.
 */
export function Muelle() {
  const navegacion = useRef<HTMLElement>(null);

  useEffect(() => {
    const visibles = new Set<string>();
    const vigia = new IntersectionObserver(
      (entradas) => {
        for (const { target, isIntersecting } of entradas) {
          if (isIntersecting) visibles.add(target.id);
          else visibles.delete(target.id);
        }
        const zona: Zona = [ZONA.INICIO, ZONA.CONTACTO].find((id) => visibles.has(id)) ?? ZONA.MEDIO;
        if (navegacion.current) navegacion.current.dataset.zona = zona;
      },
      { threshold: 0.25 },
    );
    for (const id of [ZONA.INICIO, ZONA.CONTACTO]) {
      const seccion = document.getElementById(id);
      if (seccion) vigia.observe(seccion);
    }
    return () => vigia.disconnect();
  }, []);

  return (
    <nav ref={navegacion} aria-label="Navegación rápida" className={estilos.navegacion} data-zona={ZONA.INICIO}>
      <div className={estilos.muelle}>
        <a href="#inicio" aria-label="Volver arriba" className={estilos.arriba}>
          <IconoSubir />
        </a>
        <a href="#proyectos">Proyectos</a>
        <a href="#experiencia">Experiencia</a>
        <a href={perfil.whatsapp} target="_blank" rel="noreferrer" className={estilos.principal}>
          <IconoWhatsapp />
          <span>Hablemos</span>
        </a>
      </div>
      <a href="#inicio" aria-label="Volver arriba" className={estilos.subir}>
        <span className={estilos.etiqueta}>
          <span>Volver arriba</span>
        </span>
        <span className={estilos.disco}>
          <svg viewBox="0 0 48 48" aria-hidden="true" className={estilos.aro}>
            <circle cx="24" cy="24" r="21" />
            <circle cx="24" cy="24" r="21" pathLength="1" className={estilos.avance} />
          </svg>
          <IconoSubir />
        </span>
      </a>
    </nav>
  );
}
