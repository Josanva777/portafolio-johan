"use client";

import { useEffect, useRef } from "react";
import { IconoSubir, IconoWhatsapp } from "@/components/iconos";
import { perfil } from "@/content/perfil";
import estilos from "./Muelle.module.css";

const ZONA = {
  INICIO: "inicio",
  DENTRO: "dentro",
  MEDIO: "medio",
  CONTACTO: "contacto",
} as const;

type Zona = (typeof ZONA)[keyof typeof ZONA];

/** Cuánto hay que devolverse para que cuente como un cambio de rumbo, en píxeles. */
const GIRO = 14;

/**
 * Navegación flotante. La barra acompaña el recorrido y se retira en contacto; en el celular, además, mientras se baja.
 * El botón de subir queda siempre a mano y al final se abre con su texto.
 */
export function Muelle() {
  const navegacion = useRef<HTMLElement>(null);

  useEffect(() => {
    const visibles = new Set<string>();
    const ubicar: IntersectionObserverCallback = (entradas) => {
      for (const { target, isIntersecting } of entradas) {
        if (isIntersecting) visibles.add(target.id);
        else visibles.delete(target.id);
      }
      const zona: Zona = [ZONA.INICIO, ZONA.CONTACTO, ZONA.DENTRO].find((id) => visibles.has(id)) ?? ZONA.MEDIO;
      if (navegacion.current) navegacion.current.dataset.zona = zona;
    };
    // Las puntas cuentan cuando se ve una cuarta parte. Las capas miden varias pantallas: cuentan mientras crucen el centro
    const puntas = new IntersectionObserver(ubicar, { threshold: 0.25 });
    const centro = new IntersectionObserver(ubicar, { rootMargin: "-50% 0px" });
    for (const [vigia, id] of [[puntas, ZONA.INICIO], [puntas, ZONA.CONTACTO], [centro, ZONA.DENTRO]] as const) {
      const seccion = document.getElementById(id);
      if (seccion) vigia.observe(seccion);
    }

    // En vertical la barra se quita del medio al bajar y vuelve apenas se sube
    let baja = false;
    let extremo = scrollY;
    const seguirRumbo = () => {
      if (baja ? scrollY < extremo - GIRO : scrollY > extremo + GIRO) baja = !baja;
      extremo = baja ? Math.max(extremo, scrollY) : Math.min(extremo, scrollY);
      if (navegacion.current) navegacion.current.dataset.baja = String(baja);
    };
    addEventListener("scroll", seguirRumbo, { passive: true });
    return () => {
      puntas.disconnect();
      centro.disconnect();
      removeEventListener("scroll", seguirRumbo);
    };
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
          <span>Escríbeme</span>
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
