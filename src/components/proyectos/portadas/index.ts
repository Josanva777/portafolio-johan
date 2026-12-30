// Fotos de cada proyecto. No se editan a mano: `npm run portadas` las vuelve a tomar.
import type { StaticImageData } from "next/image";
import { PLANO, type Plano } from "@/content/perfil";
import allure from "./allure.webp";
import allureMovil from "./allure-movil.webp";
import casaAngel from "./casa-angel.webp";
import casaAngelMovil from "./casa-angel-movil.webp";
import escuela from "./escuela.webp";
import escuelaMovil from "./escuela-movil.webp";
import meraqui from "./meraqui.webp";
import meraquiMovil from "./meraqui-movil.webp";
import sigp from "./sigp.webp";
import sigpMovil from "./sigp-movil.webp";

interface Fotos {
  ancha: StaticImageData;
  movil: StaticImageData;
}

export const portadas: Record<Plano, Fotos> = {
  [PLANO.SIGP]: { ancha: sigp, movil: sigpMovil },
  [PLANO.ESCUELA]: { ancha: escuela, movil: escuelaMovil },
  [PLANO.ALLURE]: { ancha: allure, movil: allureMovil },
  [PLANO.MERAQUI]: { ancha: meraqui, movil: meraquiMovil },
  [PLANO.CASA_ANGEL]: { ancha: casaAngel, movil: casaAngelMovil },
};
