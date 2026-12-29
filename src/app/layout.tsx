import type { Metadata } from "next";
import "./globals.css";
import Providers from "./providers";
import NextSiteLayout from "../components/NextSiteLayout";
import { getServerCatalog } from "../services/server-catalog";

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

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://nerdybles.vercel.app/#organization",
      name: "Nerdybles",
      url: "https://nerdybles.vercel.app/",
      description: "Tienda de coleccionables Nerdybles.",
    },
    {
      "@type": "WebSite",
      "@id": "https://nerdybles.vercel.app/#website",
      name: "Nerdybles",
      url: "https://nerdybles.vercel.app/",
      inLanguage: "es-CO",
      publisher: {
        "@id": "https://nerdybles.vercel.app/#organization",
      },
    },
  ],
};

const serializedStructuredData = JSON.stringify(structuredData).replace(
  /</g,
  "\\u003c",
);

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialCatalog = await getServerCatalog().catch(() => null);

  return (
    <html lang="es">
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializedStructuredData }}
        />
        <Providers initialCatalog={initialCatalog}>
          <NextSiteLayout>{children}</NextSiteLayout>
        </Providers>
      </body>
    </html>
  );
}
