// Única fuente de los textos y datos del sitio. Sale de la hoja de vida de Johan.

export interface Enlace {
  texto: string;
  href: string;
}

export interface Capa {
  nombre: string;
  descripcion: string;
  tecnologias: string[];
}

export const PLANO = { SIGP: "sigp", ESCUELA: "escuela", ALLURE: "allure", MERAQUI: "meraqui", CASA_ANGEL: "casa-angel" } as const;
export type Plano = (typeof PLANO)[keyof typeof PLANO];

export interface Proyecto {
  id: Plano;
  nombre: string;
  tipo: string;
  descripcion: string;
  datos: string[];
  tecnologias: string[];
  /** Qué se ve en la portada, para quien no puede verla. */
  alt: string;
  enlace?: Enlace;
}

export interface Trabajo {
  periodo: string;
  lugar: string;
  rol: string;
  puntos: string[];
}

export const perfil = {
  nombre: "Johan Sánchez",
  nombreCompleto: "Johan Sánchez Valencia",
  rol: "Desarrollador full stack",
  ciudad: "Medellín, Colombia",
  frase: "Creo aplicaciones web completas: lo que se ve y todo lo que las hace funcionar.",
  /** Lo que muestran Google, WhatsApp y LinkedIn cuando se comparte el enlace. */
  resumen: "Más de dos años creando aplicaciones web para el sector retail. Mira cinco proyectos y la arquitectura que hay detrás de cada uno.",
  correo: "johansanchezvalencia@gmail.com",
  whatsapp: `https://wa.me/573103926576?text=${encodeURIComponent("Hola, Johan. Vi tu portafolio y quiero hablar contigo sobre un proyecto.")}`,
  linkedin: "https://www.linkedin.com/in/johan-s%C3%A1nchez-5320402ba",
  github: "https://github.com/Josanva777",
  hojaDeVida: "/Johan-Sanchez-hoja-de-vida.pdf",
} as const;

export const capas: Capa[] = [
  {
    nombre: "Interfaz",
    descripcion: "Lo que la gente toca. Pantallas claras y rápidas, que se adaptan a cualquier dispositivo.",
    tecnologias: ["React", "Next.js", "TypeScript", "Vite", "Tailwind CSS", "Material UI", "shadcn/ui", "Zustand", "TanStack Query"],
  },
  {
    nombre: "Lógica",
    descripcion: "Las reglas del negocio: qué pasa, cuándo pasa y quién tiene permiso para hacerlo.",
    tecnologias: ["Node.js", "Express", "Laravel", "Spring Boot", "PHP", "Java", "Python", "APIs REST", "Webhooks", "JWT"],
  },
  {
    nombre: "Datos",
    descripcion: "Bases de datos bien modeladas, con cada dato en su sitio y a salvo de quien no debe verlo.",
    tecnologias: ["PostgreSQL", "MySQL", "SQL Server", "Supabase", "Redis"],
  },
  {
    nombre: "IA y automatización",
    descripcion: "Modelos de lenguaje y flujos automáticos que le quitan a la gente el trabajo repetitivo.",
    tecnologias: ["Claude", "Gemini", "OpenAI", "Claude Code", "n8n"],
  },
  {
    nombre: "Nube y pruebas",
    descripcion: "Cada cambio se prueba solo antes de publicarse. Lo que llega a producción, funciona.",
    tecnologias: ["Vercel", "Cloudflare", "Netlify", "Linux", "GitHub Actions", "Vitest", "Playwright", "PHPUnit"],
  },
];

export const proyectos: Proyecto[] = [
  {
    id: PLANO.SIGP,
    nombre: "SIGP Personerías",
    tipo: "Plataforma SaaS con inteligencia artificial, en prototipo funcional",
    descripcion: "Pensada para que las personerías municipales respondan tutelas y peticiones antes de que se venzan. La IA redacta el borrador y el abogado decide.",
    datos: ["Cada municipio trabaja en su propio espacio aislado", "La IA nunca recibe el nombre ni la cédula del ciudadano", "Calcula los plazos legales con los festivos de Colombia"],
    tecnologias: ["Laravel", "React", "TypeScript", "Inertia", "PostgreSQL", "Tailwind CSS"],
    alt: "Portada de SIGP Personerías: «La gestión de la personería, en una sola plataforma con inteligencia artificial»",
  },
  {
    id: PLANO.ESCUELA,
    nombre: "Escuela de la Riqueza",
    tipo: "Educación en línea con clases en vivo",
    descripcion: "Una plataforma donde los alumnos entran a clases en vivo, participan en el chat y vuelven a ver las grabaciones cuando quieran.",
    datos: ["Transmisión en vivo que se adapta a la conexión del alumno", "Chat de clase protegido desde la base de datos", "Avisos por correo cuando se acerca una clase en vivo"],
    tecnologias: ["React", "TypeScript", "Vite", "Supabase", "Cloudflare Stream", "Cloudflare R2"],
    alt: "Inicio de la Escuela de la Riqueza: «Una escuela de rediseño cerebral», junto al retrato de un hombre con gafas sobre fondo morado",
    enlace: { texto: "Visitar el sitio", href: "https://escuela-riqueza.vercel.app" },
  },
  {
    id: PLANO.ALLURE,
    nombre: "Allure Boutique",
    tipo: "Catálogo y administración para alquiler de vestidos",
    descripcion: "La clienta elige su vestido y consulta la fecha por WhatsApp. El equipo controla inventario, alquileres, lavandería y cuentas desde un solo panel.",
    datos: ["Catálogo público y panel del equipo en la misma aplicación", "Cada fila de la base de datos tiene su regla de acceso", "Las pruebas corren solas con cada cambio"],
    tecnologias: ["Next.js", "TypeScript", "Supabase", "Tailwind CSS", "Playwright", "GitHub Actions"],
    alt: "Portada de Allure Boutique: «Luzca espectacular en su próximo evento», con un vestido dorado en 3D sobre fondo verde oliva",
    enlace: { texto: "Visitar el sitio", href: "https://allure-boutique-three.vercel.app" },
  },
  {
    id: PLANO.MERAQUI,
    nombre: "Meraqui Fashion",
    tipo: "Tienda virtual con personalizador de prendas, hecha en equipo",
    descripcion: "Quien compra elige una camiseta, sube su diseño, lo acomoda sobre la prenda y hace el pedido por WhatsApp.",
    datos: ["Trabajé en el catálogo, el detalle de producto y el personalizador", "El diseño se mueve con el dedo o con el mouse", "Al compartir un producto en WhatsApp se ven su foto y su precio"],
    tecnologias: ["React", "Vite", "Tailwind CSS", "React Router", "Cloudinary", "Vercel"],
    alt: "Inicio de Meraqui Fashion: «Tu estilo, tus reglas», sobre una hilera de camisetas estampadas",
    enlace: { texto: "Visitar el sitio", href: "https://meraqui-fashion.vercel.app" },
  },
  {
    id: PLANO.CASA_ANGEL,
    nombre: "Casa Ángel Burger",
    tipo: "Página web de una hamburguesería en Girardota",
    descripcion: "El menú, la ubicación y el pedido por WhatsApp en una sola página, sin instalar nada ni crear una cuenta.",
    datos: ["El pedido se arma en cuatro pasos y sale por WhatsApp", "Las hamburguesas se desarman capa por capa al bajar", "El fuego se ajusta solo para no trabar los celulares lentos"],
    tecnologias: ["Astro", "TypeScript", "WebGL", "MapLibre", "Vercel"],
    alt: "Inicio de Casa Ángel Burger: «Antójate, que nosotros nos encargamos», junto a una hamburguesa con aureola entre llamas",
    enlace: { texto: "Visitar el sitio", href: "https://casaangel.vercel.app" },
  },
];

export const trabajos: Trabajo[] = [
  {
    periodo: "Nov. 2024 – hoy",
    lugar: "Supermercados Merkahorro",
    rol: "Desarrollador full stack",
    puntos: [
      "Creo aplicaciones web a la medida para la operación de una cadena de supermercados.",
      "Conecto la tienda en línea, el ERP y otros servicios mediante APIs REST.",
      "Automatizo procesos y tableros que antes se hacían a mano.",
      "Llevo todo a producción con pruebas automatizadas y foco en la seguridad.",
    ],
  },
  {
    periodo: "En paralelo",
    lugar: "Proyectos independientes",
    rol: "Diseño, desarrollo y publicación",
    puntos: ["Plataformas, tiendas y catálogos para clientes propios, desde la primera conversación hasta el sitio publicado."],
  },
  {
    periodo: "2025",
    lugar: "CESDE",
    rol: "Técnico asistente en desarrollo de software",
    puntos: ["Español nativo e inglés técnico."],
  },
];

export const aprendeRapido = ["Angular", "Vue", "React Native", "NestJS", "Docker", "MongoDB", "Prisma", "GraphQL", "AWS"];
