import { aprendeRapido, trabajos } from "@/content/perfil";
import estilos from "./Experiencia.module.css";

export function Experiencia() {
  return (
    <section id="experiencia" className={estilos.experiencia} aria-labelledby="titulo-experiencia">
      <h2 id="titulo-experiencia" className={`titular ${estilos.titulo}`}>
        Más de dos años creando software para el sector retail
      </h2>
      <ol className={estilos.trabajos}>
        {trabajos.map(({ periodo, lugar, rol, puntos }) => (
          <li key={lugar} className={`${estilos.trabajo} asoma`}>
            <p className={estilos.periodo}>{periodo}</p>
            <div>
              <h3>{lugar}</h3>
              <p className={estilos.rol}>{rol}</p>
            </div>
            <ul>
              {puntos.map((punto) => (
                <li key={punto}>{punto}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <p className={`${estilos.rapido} asoma`}>
        Y si tu proyecto usa otra cosa, me adapto rápido: <strong>{aprendeRapido.slice(0, -1).join(", ")} o {aprendeRapido.at(-1)}</strong>.
      </p>
    </section>
  );
}
