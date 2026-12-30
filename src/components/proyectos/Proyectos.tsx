import { IconoFlecha } from "@/components/iconos";
import { proyectos } from "@/content/perfil";
import { planos } from "./planos";
import { Portada } from "./Portada";
import estilos from "./Proyectos.module.css";
import { Ventana } from "./Ventana";

export function Proyectos() {
  return (
    <section id="proyectos" className={estilos.proyectos} aria-labelledby="titulo-proyectos">
      <div className={estilos.intro}>
        <h2 id="titulo-proyectos" className="titular">
          Cinco proyectos y la arquitectura que hay detrás
        </h2>
        <p className={estilos.pista}>
          <span className={estilos.conMouse}>Pasa el cursor sobre cada uno para ver cómo está construido.</span>
          <span className={estilos.conDedo}>Desliza cada uno para ver cómo está construido.</span>
        </p>
      </div>
      <ul>
        {proyectos.map(({ id, nombre, tipo, descripcion, datos, tecnologias, alt, enlace }) => (
          <li key={id} className={estilos.puesto}>
            <article className={estilos.panel} data-proyecto={id}>
              <div className={estilos.encabezado}>
                <h3 className="titular">{nombre}</h3>
                <p className={estilos.tipo}>{tipo}</p>
              </div>
              <Ventana nombre={nombre} etapas={planos[id]}>
                <Portada id={id} alt={alt} />
              </Ventana>
              <div className={estilos.texto}>
                <p className={estilos.descripcion}>{descripcion}</p>
                <ul className={estilos.datos}>
                  {datos.map((dato) => (
                    <li key={dato}>{dato}</li>
                  ))}
                </ul>
                <p className={estilos.tecnologias}>{tecnologias.join(", ")}</p>
                {enlace && (
                  <a href={enlace.href} target="_blank" rel="noreferrer" className={estilos.enlace}>
                    {enlace.texto}
                    <IconoFlecha />
                  </a>
                )}
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
