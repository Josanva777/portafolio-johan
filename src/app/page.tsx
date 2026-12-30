import { Contacto } from "@/components/contacto/Contacto";
import { Dentro } from "@/components/dentro/Dentro";
import { Escenario } from "@/components/escenario/Escenario";
import { Trazo } from "@/components/escenario/Trazo";
import { Experiencia } from "@/components/experiencia/Experiencia";
import { Hero } from "@/components/hero/Hero";
import { Muelle } from "@/components/muelle/Muelle";
import { Proyectos } from "@/components/proyectos/Proyectos";
import { capas, perfil } from "@/content/perfil";
import { SITIO } from "@/content/sitio";
import estilos from "./page.module.css";

/** Ficha para buscadores. */
const ficha = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: perfil.nombreCompleto,
  jobTitle: perfil.rol,
  description: perfil.resumen,
  url: SITIO,
  image: `${SITIO}/modelo/afiche.webp`,
  address: { "@type": "PostalAddress", addressLocality: "Medellín", addressCountry: "CO" },
  knowsAbout: capas.flatMap((capa) => capa.tecnologias),
  sameAs: [perfil.linkedin, perfil.github],
};

export default function Pagina() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ficha).replace(/</g, "\\u003c") }} />
      <a href="#proyectos" className="saltar">
        Ir a los proyectos
      </a>
      <Escenario>
        <Trazo />
      </Escenario>
      <main className={estilos.principal}>
        <Hero />
        <Dentro />
        {/* Tapa el escenario: mientras cubre la pantalla, el motor 3D descansa */}
        <div id="tapa" className={estilos.tapa}>
          <Proyectos />
          <Experiencia />
        </div>
        <Contacto />
      </main>
      <Muelle />
    </>
  );
}
