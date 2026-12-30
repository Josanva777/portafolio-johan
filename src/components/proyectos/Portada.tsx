import { getImageProps } from "next/image";
import type { Plano } from "@/content/perfil";
import { portadas } from "./portadas";
import estilos from "./Ventana.module.css";

interface PropsPortada {
  id: Plano;
  alt: string;
}

/** Foto del proyecto: en el celular se ve su versión de celular; en las demás pantallas, la de escritorio. */
export function Portada({ id, alt }: PropsPortada) {
  const { ancha, movil } = portadas[id];
  const { props: enMovil } = getImageProps({ src: movil, alt, quality: 85, sizes: "94vw" });
  const { props: enAncha } = getImageProps({ src: ancha, alt, quality: 85, sizes: "(max-aspect-ratio: 5/4) 94vw, 58vw" });

  return (
    <picture>
      <source media="(max-width: 620px) and (max-aspect-ratio: 5/4)" srcSet={enMovil.srcSet} sizes={enMovil.sizes} />
      <img {...enAncha} alt={alt} className={estilos.captura} />
    </picture>
  );
}
