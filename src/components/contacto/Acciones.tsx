import { IconoDescarga, IconoFlecha, IconoWhatsapp } from "@/components/iconos";
import { perfil } from "@/content/perfil";
import estilos from "./Contacto.module.css";

const externo = { target: "_blank", rel: "noreferrer" } as const;

export function Acciones() {
  return (
    <div className={estilos.acciones}>
      <a href={perfil.whatsapp} {...externo} className="boton boton--claro">
        <IconoWhatsapp />
        Escríbeme por WhatsApp
      </a>
      <a href={`mailto:${perfil.correo}`} className={estilos.correo}>
        {perfil.correo}
      </a>
      <ul className={estilos.redes}>
        <li>
          <a href={perfil.linkedin} {...externo}>
            LinkedIn <IconoFlecha />
          </a>
        </li>
        <li>
          <a href={perfil.github} {...externo}>
            GitHub <IconoFlecha />
          </a>
        </li>
        <li>
          <a href={perfil.hojaDeVida} download>
            Hoja de vida <IconoDescarga />
          </a>
        </li>
      </ul>
    </div>
  );
}
