import type { Metadata, Viewport } from "next";
import { Archivo, Martian_Mono } from "next/font/google";
import { Visitas } from "@/components/visitas/Visitas";
import { perfil } from "@/content/perfil";
import { SITIO } from "@/content/sitio";
import "./globals.css";

const texto = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--f-texto" });
const plano = Martian_Mono({ subsets: ["latin"], axes: ["wdth"], variable: "--f-plano", preload: false });

const titulo = `${perfil.nombre}, ${perfil.rol.toLowerCase()} en Medellín`;

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: titulo,
  description: perfil.resumen,
  authors: [{ name: perfil.nombreCompleto, url: SITIO }],
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "es_CO", url: "/", siteName: perfil.nombre, title: titulo, description: perfil.resumen },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#c1121f", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${texto.variable} ${plano.variable}`}>
      <body>
        {children}
        <Visitas />
      </body>
    </html>
  );
}
