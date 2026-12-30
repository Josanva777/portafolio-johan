// Cómo está hecho cada proyecto por dentro. Se lee de izquierda a derecha (de arriba abajo en el celular).
import { PLANO, type Plano } from "@/content/perfil";

export interface Pieza {
  nombre: string;
  nota: string;
}

export interface Etapa {
  titulo: string;
  piezas: Pieza[];
}

export const planos: Record<Plano, Etapa[]> = {
  [PLANO.SIGP]: [
    {
      titulo: "Entrada",
      piezas: [{ nombre: "Dominio propio", nota: "retiro.sigp.co identifica al municipio" }],
    },
    {
      titulo: "Controles",
      piezas: [
        { nombre: "Sesión", nota: "pertenece a ese municipio" },
        { nombre: "Módulo", nota: "está en su plan" },
        { nombre: "Permiso", nota: "por cada acción" },
      ],
    },
    {
      titulo: "Aplicación",
      piezas: [
        { nombre: "Laravel + React", nota: "tutelas, peticiones y plazos" },
        { nombre: "Asistente con IA", nota: "quita los datos personales antes de enviar" },
      ],
    },
    {
      titulo: "Datos",
      piezas: [
        { nombre: "PostgreSQL", nota: "un esquema aislado por municipio" },
        { nombre: "Auditoría", nota: "quién hizo qué y cuándo" },
      ],
    },
  ],
  [PLANO.ESCUELA]: [
    {
      titulo: "En vivo",
      piezas: [
        { nombre: "OBS", nota: "cámara y sonido del profesor" },
        { nombre: "Cloudflare Stream", nota: "ajusta la calidad a cada conexión" },
      ],
    },
    {
      titulo: "Aplicación",
      piezas: [
        { nombre: "Sala de clase", nota: "React + Vite: video, chat y retroceso" },
        { nombre: "Panel", nota: "alumnos, clases y métricas" },
      ],
    },
    {
      titulo: "Servicios",
      piezas: [
        { nombre: "Supabase", nota: "cuentas, chat y permisos" },
        { nombre: "Funciones", nota: "avisos por correo con Resend" },
      ],
    },
    {
      titulo: "Archivo",
      piezas: [
        { nombre: "Cloudflare R2", nota: "grabaciones de cada clase" },
        { nombre: "Worker", nota: "procesa los videos" },
      ],
    },
  ],
  [PLANO.ALLURE]: [
    {
      titulo: "Personas",
      piezas: [
        { nombre: "Clienta", nota: "elige y pregunta por WhatsApp" },
        { nombre: "Equipo", nota: "entra al panel con su rol" },
      ],
    },
    {
      titulo: "Next.js",
      piezas: [
        { nombre: "Catálogo", nota: "público y rápido" },
        { nombre: "Panel", nota: "inventario, alquileres, lavandería y cuentas" },
      ],
    },
    {
      titulo: "Seguridad",
      piezas: [
        { nombre: "Rol", nota: "se revisa en el servidor" },
        { nombre: "Fila", nota: "la base vuelve a validar (RLS)" },
      ],
    },
    {
      titulo: "Base y entrega",
      piezas: [
        { nombre: "Supabase", nota: "datos, fotos y auditoría" },
        { nombre: "GitHub Actions", nota: "prueba todo antes de publicar" },
      ],
    },
  ],
  [PLANO.MERAQUI]: [
    {
      titulo: "Personas",
      piezas: [
        { nombre: "Comprador", nota: "elige una prenda o sube su diseño" },
        { nombre: "Empresa", nota: "cotiza uniformes y eventos" },
      ],
    },
    {
      titulo: "React",
      piezas: [
        { nombre: "Catálogo", nota: "filtros, búsqueda y detalle" },
        { nombre: "Editor", nota: "mueve y ajusta el diseño sobre la prenda" },
      ],
    },
    {
      titulo: "Servicios",
      piezas: [
        { nombre: "Cloudinary", nota: "cada foto, al tamaño justo" },
        { nombre: "Vercel", nota: "le pone foto y precio al enlace que se comparte" },
      ],
    },
    {
      titulo: "Pedido",
      piezas: [{ nombre: "WhatsApp", nota: "llega escrito, con la prenda elegida" }],
    },
  ],
  [PLANO.CASA_ANGEL]: [
    {
      titulo: "Cliente",
      piezas: [{ nombre: "Celular", nota: "entra sin crear una cuenta" }],
    },
    {
      titulo: "Página",
      piezas: [
        { nombre: "Astro", nota: "una sola página, que llega armada" },
        { nombre: "WebGL", nota: "fuego que se ajusta a cada celular" },
      ],
    },
    {
      titulo: "Contenido",
      piezas: [
        { nombre: "Menú", nota: "hamburguesas que se desarman por capas" },
        { nombre: "MapLibre", nota: "mapa abierto para llegar al local" },
      ],
    },
    {
      titulo: "Salida",
      piezas: [
        { nombre: "WhatsApp", nota: "el pedido, directo al negocio" },
        { nombre: "Vercel", nota: "publica sola cada cambio" },
      ],
    },
  ],
};
