import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CARGO / WORKING CAPITAL — Optimizador de Cubicaje ISO y Capital de Trabajo",
  description:
    "Optimiza cubicaje ISO, tarifas LCL/FCL y costo de capital en tránsito para operaciones de comercio exterior en Colombia.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
