import Script from "next/script";
import { ANALITICA } from "@/content/sitio";

/** Europa pide permiso antes de guardar cookies. Allá no se guardan, y así nadie tiene que ver un aviso. */
const SIN_COOKIES = "AT BE BG CH CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK".split(" ");

const ordenes = `
window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
gtag("consent", "default", { analytics_storage: "denied", region: ${JSON.stringify(SIN_COOKIES)} });
gtag("js", new Date());
gtag("config", ${JSON.stringify(ANALITICA)});
`;

/**
 * Cuenta las visitas con Google Analytics, sin nada de publicidad.
 * El momento está medido: pedido desde el principio le quita señal al dibujo de la carga, y dejado para después de la
 * entrada congela la escena un instante. Entre los dos no se nota.
 */
export function Visitas() {
  if (!ANALITICA) return null;
  return (
    <>
      <Script id="visitas" strategy="lazyOnload">
        {ordenes}
      </Script>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${ANALITICA}`} strategy="lazyOnload" />
    </>
  );
}
