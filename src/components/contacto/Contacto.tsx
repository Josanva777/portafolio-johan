import { perfil } from "@/content/perfil";
import { ANALITICA } from "@/content/sitio";
import { Acciones } from "./Acciones";
import estilos from "./Contacto.module.css";
import { Hora } from "./Hora";

export function Contacto() {
  return (
    <section id="contacto" className={estilos.contacto} aria-labelledby="titulo-contacto">
      <div className={estilos.cuerpo}>
        <h2 id="titulo-contacto" className={`titular ${estilos.titulo}`}>
          ¿Qué necesitas construir?
        </h2>
        <p className={estilos.texto}>Cuéntamelo por WhatsApp o por correo. Trabajo en frontend, en backend o de punta a punta.</p>
        <Acciones />
      </div>
      <footer className={estilos.pie}>
        <p>{perfil.nombreCompleto}</p>
        <Hora />
        {/* Google exige decirlo en el sitio, con este enlace */}
        {ANALITICA && (
          <p>
            Visitas medidas con{" "}
            <a href="https://policies.google.com/technologies/partner-sites?hl=es-419" target="_blank" rel="noreferrer">
              Google Analytics
            </a>
          </p>
        )}
      </footer>
    </section>
  );
}
