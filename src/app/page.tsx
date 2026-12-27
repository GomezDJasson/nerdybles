import type { Metadata } from "next";
import { getFreshCatalog } from "../services/catalog";
import HomePageClient from "./HomePageClient";

export const metadata: Metadata = {
  title: "Nerdybles | Figuras y coleccionables",
  description:
    "Descubre figuras, personajes y objetos coleccionables en Nerdybles. Explora novedades, categorías y productos destacados.",
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage() {
  const initialCatalog = await getFreshCatalog().catch(() => null);

  return <HomePageClient initialCatalog={initialCatalog} />;
}
