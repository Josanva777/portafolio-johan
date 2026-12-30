"use client";

import { useEffect, useState } from "react";

const formato = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });

/** La hora solo existe en el navegador: así el HTML estático no se contradice al hidratar. */
export function Hora() {
  const [hora, setHora] = useState("");

  useEffect(() => {
    const poner = () => setHora(formato.format(new Date()));
    poner();
    const reloj = setInterval(poner, 15_000);
    return () => clearInterval(reloj);
  }, []);

  return <p>{hora ? `En Medellín son las ${hora}` : "Medellín, Colombia"}</p>;
}
