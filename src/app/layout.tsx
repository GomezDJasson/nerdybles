import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
import NextSiteLayout from "../components/NextSiteLayout";

export const metadata: Metadata = {
  metadataBase: new URL("https://nerdybles.vercel.app"),
  title: "Nerdybles",
  description: "Tienda de coleccionables Nerdybles.",
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: "Nerdybles",
    title: "Nerdybles",
    description: "Tienda de coleccionables Nerdybles.",
  },
  twitter: {
    card: "summary",
    title: "Nerdybles",
    description: "Tienda de coleccionables Nerdybles.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body>
        <Providers>
          <NextSiteLayout>{children}</NextSiteLayout>
        </Providers>
      </body>
    </html>
  );
}
