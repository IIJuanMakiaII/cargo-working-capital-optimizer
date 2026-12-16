import type { Metadata } from "next";
import { Archivo, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], variable: "--font-archivo", axes: ["wdth"] });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], variable: "--font-plex", weight: ["400", "600"] });

export const metadata: Metadata = {
  title: "CARGO / WORKING CAPITAL — Optimizador de Cubicaje ISO y Capital de Trabajo",
  description:
    "Optimiza cubicaje ISO, tarifas LCL/FCL y costo de capital en tránsito para operaciones de comercio exterior en Colombia.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`h-full antialiased ${archivo.variable} ${plexMono.variable}`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
