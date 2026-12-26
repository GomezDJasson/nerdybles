import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nerdybles",
  description: "Tienda de coleccionables Nerdybles.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}