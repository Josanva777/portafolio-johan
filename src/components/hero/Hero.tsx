import { IconoBajar, IconoJalar, IconoWhatsapp } from "@/components/iconos";
import { perfil } from "@/content/perfil";
import estilos from "./Hero.module.css";

/** El nombre gigante y el personaje los pinta el escenario 3D; aquí va el texto real. */
export function Hero() {
  return (
    <section id="inicio" className={estilos.hero}>
      <header className={estilos.barra}>
        <p className={estilos.ciudad}>{perfil.ciudad}</p>
        <nav aria-label="Secciones" className={estilos.enlaces}>
          <a href="#proyectos">Proyectos</a>
          <a href="#experiencia">Experiencia</a>
          <a href="#contacto">Contacto</a>
        </nav>
      </header>
      <h1 className="oculto">
        {perfil.nombre}, {perfil.rol.toLowerCase()} en Medellín
      </h1>
      <div id="pie-heroe" className={estilos.pie}>
        {/* En vertical: el límite entre lo que se ve y lo que no. Lo mueven el dedo, el scroll y el motor 3D (src/three/cortina.ts) */}
        <div id="cortina" className={estilos.cortina}>
          <div className={estilos.corredera}>
            <span>Frontend</span>
            <button type="button" aria-label="Ver los rayos X del retrato" aria-pressed="false">
              <IconoJalar />
            </button>
            <span>Backend</span>
          </div>
        </div>
        <div>
          <p className={estilos.rol}>{perfil.rol}</p>
          <p className={estilos.frase}>{perfil.frase}</p>
        </div>
        <div className={estilos.acciones}>
          <a href="#proyectos" className="boton boton--claro">
            Ver proyectos
          </a>
          <a href={perfil.whatsapp} target="_blank" rel="noreferrer" className="boton boton--borde">
            <IconoWhatsapp />
            Escríbeme
          </a>
        </div>
        <a href="#dentro" aria-label="Seguir bajando" className={`bajar ${estilos.bajar}`}>
          <IconoBajar />
        </a>
      </div>
    </section>
  );
}
