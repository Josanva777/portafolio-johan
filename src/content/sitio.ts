/** Dirección pública del sitio. Vercel la entrega al publicar; con dominio propio, define SITIO_URL. */
const dominio = process.env.SITIO_URL ?? process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITIO = dominio ? `https://${dominio.replace(/^https?:\/\//, "")}` : "http://localhost:3200";

/** ID de medición de Google Analytics (`G-…`). Solo existe en producción: las vistas previas y las pruebas locales no cuentan como visitas. */
export const ANALITICA = process.env.GOOGLE_ANALYTICS_ID;
